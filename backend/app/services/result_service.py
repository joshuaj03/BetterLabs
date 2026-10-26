"""Diagnostic result service for BetterLab.

Handles result entry, template generation from billed tests, abnormal clinical flagging,
print-locking enforcement, and full audit logging of result amendments.
"""

import logging
import json
from typing import Optional, List, Tuple
from datetime import datetime, timezone, time
from sqlalchemy.orm import Session
from sqlalchemy import desc, or_, and_, cast, String
from fastapi import HTTPException, status

from app.models.bill import Bill
from app.models.result import LabResult, LabResultItem, LabCultureSensitivity
from app.models.lab_test import LabTest, LabTestParameterLink
from app.models.test_parameter import LabTestParameter
from app.models.patient import Patient
from app.models.audit_log import AuditLog
from app.schemas.result import LabResultSaveRequest

logger = logging.getLogger("betterlab.results")


def get_or_create_result_for_bill(db: Session, bill_id: int) -> LabResult:
    """Fetch existing result for a bill, or automatically assemble a blank template
    containing all parameters linked to the billed tests. Synchronizes any newly added
    tests or previously unlinked test parameters.
    """
    bill = db.query(Bill).filter(Bill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bill not found.")

    if bill.is_cancelled:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot enter results for a cancelled bill.")

    result = db.query(LabResult).filter(LabResult.bill_id == bill_id).first()
    if not result:
        result = LabResult(
            bill_id=bill.id,
            patient_id=bill.patient_id,
            status="Draft",
            is_locked=False,
            technician_name="",
            notes="",
        )
        db.add(result)
        db.flush()

    # Ensure all billed tests have parameters and are present in result items
    # Key by (lab_test_id, parameter_id) pair so if multiple billed tests reuse one parameter, both get result rows
    existing_pairs = {(it.lab_test_id, it.parameter_id) for it in result.items}
    added_new = False

    for bill_item in bill.items:
        test = db.query(LabTest).filter(LabTest.id == bill_item.lab_test_id).first()
        if not test:
            continue

        # If test has no parameters attached, auto-create/link one matching test_name
        if not test.parameter_links:
            param = db.query(LabTestParameter).filter(
                LabTestParameter.parameter == test.test_name,
                LabTestParameter.department_id == test.department_id,
            ).first()
            if not param:
                param = LabTestParameter(
                    parameter=test.test_name,
                    rate=test.total_amount,
                    unit="",
                    department_id=test.department_id,
                    ref_range="",
                )
                db.add(param)
                db.flush()
            link = LabTestParameterLink(lab_test_id=test.id, parameter_id=param.id, display_order=1)
            db.add(link)
            db.flush()
            db.refresh(test)

        # Ensure all parameters linked to this test are present in result items
        for link in test.parameter_links:
            param = link.parameter
            if not param:
                continue
            pair = (test.id, param.id)
            if pair in existing_pairs:
                continue
            existing_pairs.add(pair)
            result_item = LabResultItem(
                result_id=result.id,
                lab_test_id=test.id,
                parameter_id=param.id,
                parameter_name=param.parameter,
                unit=param.unit or "",
                ref_range=param.ref_range or "",
                result_value="",
                is_abnormal=False,
                remarks="",
            )
            db.add(result_item)
            added_new = True

    if added_new:
        db.commit()
        db.refresh(result)

    return result


def save_result_data(db: Session, bill_id: int, data: LabResultSaveRequest) -> LabResult:
    """Save or update test observations with abnormal flags, instance-level unit/ref_range overrides,
    technician assignment, department print-lock verification, and audit trail tracking.
    """
    result = db.query(LabResult).filter(LabResult.bill_id == bill_id).first()
    if not result:
        result = get_or_create_result_for_bill(db, bill_id)

    # Check whole report lock rule
    if result.is_locked and not data.force_override:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "This result report has already been completely printed/generated and is locked against modifications. "
                "To amend it, check 'Confirm Amendment' with caution."
            ),
        )

    # Capture old state for audit
    old_state = {
        item.parameter_name: {
            "value": item.result_value,
            "abnormal": item.is_abnormal,
            "unit": item.unit,
            "ref_range": item.ref_range,
            "is_locked": item.is_locked,
        }
        for item in result.items
    }

    # Map update values with fallback resolution (id -> (lab_test_id, parameter_id) -> parameter_id)
    id_map = {item.id: item for item in result.items if item.id}
    pair_map = {(item.lab_test_id, item.parameter_id): item for item in result.items}
    param_map = {item.parameter_id: item for item in result.items}

    for update_item in data.items:
        existing_item = None
        if update_item.id and update_item.id in id_map:
            existing_item = id_map[update_item.id]
        elif update_item.lab_test_id and (update_item.lab_test_id, update_item.parameter_id) in pair_map:
            existing_item = pair_map[(update_item.lab_test_id, update_item.parameter_id)]
        else:
            existing_item = param_map.get(update_item.parameter_id)
        if existing_item:
            # If this individual item is locked and amendment not forced
            if existing_item.is_locked and not data.force_override:
                # Disallow modifying value of locked item without amendment override
                if existing_item.result_value != update_item.result_value.strip():
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=(
                            f"Parameter '{existing_item.parameter_name}' belongs to a locked/printed department. "
                            "To amend it, activate 'Unlock for Amendment' with caution."
                        ),
                    )
                continue

            existing_item.result_value = update_item.result_value.strip()
            existing_item.is_abnormal = update_item.is_abnormal
            if update_item.unit is not None:
                existing_item.unit = update_item.unit.strip()
            if update_item.ref_range is not None:
                existing_item.ref_range = update_item.ref_range.strip()
            if update_item.remarks is not None:
                existing_item.remarks = update_item.remarks.strip()

    if data.technician_name is not None:
        result.technician_name = data.technician_name.strip()

    if data.notes is not None:
        result.notes = data.notes.strip()

    if data.culture_specimen is not None:
        result.culture_specimen = data.culture_specimen.strip()
    if data.culture_growth is not None:
        result.culture_growth = data.culture_growth.strip()
    if data.culture_colony_count is not None:
        result.culture_colony_count = data.culture_colony_count.strip()
    if data.culture_organism_1 is not None:
        result.culture_organism_1 = data.culture_organism_1.strip()
    if data.culture_organism_2 is not None:
        result.culture_organism_2 = data.culture_organism_2.strip()
    if data.culture_organism_3 is not None:
        result.culture_organism_3 = data.culture_organism_3.strip()

    if data.sensitivities is not None:
        db.query(LabCultureSensitivity).filter(LabCultureSensitivity.result_id == result.id).delete()
        for idx, item in enumerate(data.sensitivities):
            sens_row = LabCultureSensitivity(
                result_id=result.id,
                order_idx=idx + 1,
                antibiotic_name=item.antibiotic_name.strip(),
                sensitivity_pattern_1=(item.sensitivity_pattern_1 or "").strip(),
                sensitivity_pattern_2=(item.sensitivity_pattern_2 or "").strip(),
                sensitivity_pattern_3=(item.sensitivity_pattern_3 or "").strip(),
                zone_of_inhibition_1=(item.zone_of_inhibition_1 or "").strip(),
                zone_of_inhibition_2=(item.zone_of_inhibition_2 or "").strip(),
                zone_of_inhibition_3=(item.zone_of_inhibition_3 or "").strip(),
                diameter_s=(item.diameter_s or "").strip(),
                diameter_ms=(item.diameter_ms or "").strip(),
                diameter_r=(item.diameter_r or "").strip(),
            )
            db.add(sens_row)

    # Determine status & locking state
    all_locked = all(it.is_locked for it in result.items) and len(result.items) > 0

    if all_locked:
        result.status = "Printed"
        result.is_locked = True
    elif data.status == "Draft":
        if result.status == "Partial" or any(it.is_locked for it in result.items):
            result.status = "Partial"
        else:
            result.status = "Draft"
    else:
        result.status = data.status

    # Lock the parent bill so tests cannot be altered
    bill = db.query(Bill).filter(Bill.id == bill_id).first()
    if bill:
        bill.is_locked = True

    new_state = {
        item.parameter_name: {
            "value": item.result_value,
            "abnormal": item.is_abnormal,
            "unit": item.unit,
            "ref_range": item.ref_range,
            "is_locked": item.is_locked,
        }
        for item in result.items
    }

    # Record Audit Log
    log_action = "UPDATE" if result.is_locked else "SAVE"
    db.add(AuditLog(
        entity_type="Result",
        entity_id=result.id,
        action=log_action,
        user_name=data.user_name,
        details=f"{'Amended' if result.is_locked else 'Saved'} test results for Bill #{bill.bill_no if bill else bill_id}.",
        old_data=json.dumps(old_state),
        new_data=json.dumps(new_state),
        timestamp=datetime.now(timezone.utc),
    ))

    db.commit()
    db.refresh(result)
    return result


def get_results_list(
    db: Session,
    search: Optional[str] = None,
    status: Optional[str] = None,
    from_date: Optional[str] = None,
    to_date: Optional[str] = None,
    limit: int = 100,
    offset: int = 0,
) -> Tuple[List[LabResult], int]:
    """Retrieve laboratory results with search, status filtering, date range filtering, and pagination for Result Registry."""
    query = (
        db.query(LabResult)
        .join(Bill, LabResult.bill_id == Bill.id)
        .join(Patient, LabResult.patient_id == Patient.id)
    )

    if status:
        query = query.filter(LabResult.status == status)

    if from_date and from_date.strip():
        try:
            d_str = from_date.strip()
            if "T" in d_str:
                from_dt = datetime.fromisoformat(d_str.replace("Z", "+00:00"))
            else:
                from_dt = datetime.combine(datetime.strptime(d_str, "%Y-%m-%d").date(), time.min)
            query = query.filter(or_(Bill.bill_date >= from_dt, LabResult.created_at >= from_dt))
        except Exception:
            pass

    if to_date and to_date.strip():
        try:
            d_str = to_date.strip()
            if "T" in d_str:
                to_dt = datetime.fromisoformat(d_str.replace("Z", "+00:00"))
            else:
                to_dt = datetime.combine(datetime.strptime(d_str, "%Y-%m-%d").date(), time.max)
            query = query.filter(or_(Bill.bill_date <= to_dt, LabResult.created_at <= to_dt))
        except Exception:
            pass

    if search and search.strip():
        clean_search = search.strip().lstrip('#').strip()
        search_fmt = f"%{clean_search}%"
        query = query.filter(
            or_(
                cast(Bill.bill_no, String).ilike(f"%{clean_search}%"),
                Patient.name.ilike(search_fmt),
                Patient.phone.ilike(search_fmt),
                Bill.doctor_name.ilike(search_fmt),
                LabResult.technician_name.ilike(search_fmt),
            )
        )

    total_count = query.count()
    # Sorted by date & time descending (clinical bill date, latest result update, and bill number)
    results = (
        query.order_by(
            desc(Bill.bill_date),
            desc(LabResult.updated_at),
            desc(LabResult.created_at),
            desc(Bill.bill_no),
        )
        .offset(offset)
        .limit(limit)
        .all()
    )
    return results, total_count


def get_pending_result_bills(
    db: Session,
    search: Optional[str] = None,
    from_date: Optional[str] = None,
    to_date: Optional[str] = None,
    limit: int = 100,
) -> Tuple[List[Bill], int]:
    """Retrieve bills that either have no result entered yet or have pending/draft/partial results, with date filtering."""
    query = (
        db.query(Bill)
        .join(Patient, Bill.patient_id == Patient.id)
        .outerjoin(LabResult, Bill.id == LabResult.bill_id)
        .filter(
            Bill.is_cancelled == False,
            or_(
                LabResult.id == None,
                and_(
                    LabResult.status.in_(["Draft", "Partial"]),
                    LabResult.is_locked == False,
                ),
            ),
        )
    )

    if from_date and from_date.strip():
        try:
            d_str = from_date.strip()
            if "T" in d_str:
                from_dt = datetime.fromisoformat(d_str.replace("Z", "+00:00"))
            else:
                from_dt = datetime.combine(datetime.strptime(d_str, "%Y-%m-%d").date(), time.min)
            query = query.filter(Bill.bill_date >= from_dt)
        except Exception:
            pass

    if to_date and to_date.strip():
        try:
            d_str = to_date.strip()
            if "T" in d_str:
                to_dt = datetime.fromisoformat(d_str.replace("Z", "+00:00"))
            else:
                to_dt = datetime.combine(datetime.strptime(d_str, "%Y-%m-%d").date(), time.max)
            query = query.filter(Bill.bill_date <= to_dt)
        except Exception:
            pass

    if search and search.strip():
        clean_search = search.strip().lstrip('#').strip()
        search_fmt = f"%{clean_search}%"
        query = query.filter(
            or_(
                cast(Bill.bill_no, String).ilike(f"%{clean_search}%"),
                Patient.name.ilike(search_fmt),
                Patient.phone.ilike(search_fmt),
                Bill.doctor_name.ilike(search_fmt),
            )
        )

    total_count = query.count()
    # Sorted by date & time descending (most recent clinical date & creation first, then sequential bill_no)
    items = query.order_by(desc(Bill.bill_date), desc(Bill.created_at), desc(Bill.bill_no)).limit(limit).all()
    return items, total_count


def mark_result_as_printed(
    db: Session,
    result_id: int,
    user_name: str = "Staff",
    department: Optional[str] = None,
) -> LabResult:
    """Lock result items upon printing or PDF generation. If a specific department is provided,
    locks only that department's observations. Locks the entire report only when all departments are printed.
    """
    result = db.query(LabResult).filter(LabResult.id == result_id).first()
    if not result:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Result report not found.")

    bill = db.query(Bill).filter(Bill.id == result.bill_id).first()
    bill_no = bill.bill_no if bill else result.bill_id

    if department and department != "All":
        dept_clean = department.strip().lower()
        locked_count = 0
        for item in result.items:
            item_dept = ""
            if item.lab_test and item.lab_test.department:
                item_dept = item.lab_test.department.name
            elif item.parameter and item.parameter.department:
                item_dept = item.parameter.department.name
            
            if item_dept.strip().lower() == dept_clean:
                item.is_locked = True
                locked_count += 1

        # Track in printed_departments
        current_printed = [d.strip() for d in (result.printed_departments or "").split(",") if d.strip()]
        if department not in current_printed:
            current_printed.append(department)
        result.printed_departments = ",".join(current_printed)

        # Check if all items across all tests are now locked
        all_locked = all(it.is_locked for it in result.items) and len(result.items) > 0
        if all_locked:
            result.is_locked = True
            result.status = "Printed"
        else:
            result.is_locked = False
            result.status = "Partial"

        details_msg = f"Printed and locked {department} department results ({locked_count} items) for Bill #{bill_no}."
    else:
        for item in result.items:
            item.is_locked = True
        result.is_locked = True
        result.status = "Printed"
        all_depts = set()
        for item in result.items:
            if item.lab_test and item.lab_test.department:
                all_depts.add(item.lab_test.department.name)
            elif item.parameter and item.parameter.department:
                all_depts.add(item.parameter.department.name)
        result.printed_departments = ",".join(all_depts)
        details_msg = f"Printed and locked official test report for all departments for Bill #{bill_no}."

    result.printed_at = datetime.now(timezone.utc)
    result.printed_by = user_name

    if bill:
        bill.is_locked = True

    db.add(AuditLog(
        entity_type="Result",
        entity_id=result.id,
        action="PRINT",
        user_name=user_name,
        details=details_msg,
        timestamp=datetime.now(timezone.utc),
    ))

    db.commit()
    db.refresh(result)
    return result


def delete_result_report(db: Session, result_id: int, user_name: str = "Staff") -> dict:
    """Delete a result report. Unlocks the parent bill so it can be edited if needed."""
    result = db.query(LabResult).filter(LabResult.id == result_id).first()
    if not result:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Result report not found.")

    bill_id = result.bill_id
    bill = db.query(Bill).filter(Bill.id == bill_id).first()

    db.add(AuditLog(
        entity_type="Result",
        entity_id=result_id,
        action="DELETE",
        user_name=user_name,
        details=f"Deleted result report for Bill #{bill.bill_no if bill else bill_id}. Bill unlocked for edits.",
        timestamp=datetime.now(timezone.utc),
    ))

    db.delete(result)

    # Unlock the bill
    if bill:
        bill.is_locked = False

    db.commit()
    return {"status": "success", "message": f"Result report deleted. Bill #{bill.bill_no if bill else bill_id} unlocked."}
