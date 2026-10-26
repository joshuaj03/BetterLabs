"""Laboratory billing service for BetterLab.

Enforces business rules:
1. Annual sequential bill numbers (e.g., 20260001, 20260002).
2. Deletion vs. Cancellation logic:
   - If a bill is the latest bill of the year (no subsequent bill exists), it may be deleted.
   - If subsequent bills exist, hard deletion is blocked to prevent sequence gaps; bill is marked 'CANCELLED'.
3. Lock validation:
   - If results have been entered/generated for a bill, editing and deleting are blocked.
4. Comprehensive Audit Logging:
   - Immutable record in audit_logs of who performed what, when, and old vs new state.
"""

import logging
import json
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from sqlalchemy import func
from fastapi import HTTPException, status

from app.models.bill import Bill, BillItem, BillCounter
from app.models.patient import Patient
from app.models.doctor import Doctor
from app.models.department import Department
from app.models.lab_test import LabTest
from app.models.result import LabResult
from app.models.audit_log import AuditLog
from app.schemas.bill import BillCreate, BillUpdate, BillCancelRequest
from app.schemas.patient import format_age_display

logger = logging.getLogger("betterlab.billing")


def get_next_bill_number(db: Session, current_year: int = None, reserve: bool = False) -> int:
    """Generate the next integer bill number in sequence for the current year.

    Uses the BillCounter table with row-level locking (SELECT ... FOR UPDATE)
    to prevent race conditions and duplicate bill numbers between concurrent
    LAN reception terminals.
    
    Formula: YYYY0001, YYYY0002...
    Example for 2026: 20260001.
    """
    if current_year is None:
        current_year = datetime.now(timezone.utc).year

    min_bill_no = current_year * 10000 + 1
    max_bill_no = (current_year + 1) * 10000

    query = db.query(BillCounter).filter(BillCounter.year == current_year)
    if reserve:
        query = query.with_for_update()

    counter = query.first()

    highest = (
        db.query(func.max(Bill.bill_no))
        .filter(Bill.bill_no >= min_bill_no, Bill.bill_no < max_bill_no)
        .scalar()
    )
    last_seq = (highest % 10000) if highest else 0

    if not counter:
        counter = BillCounter(year=current_year, last_sequence=last_seq)
        db.add(counter)
        db.flush()
        if reserve:
            counter = db.query(BillCounter).filter(BillCounter.year == current_year).with_for_update().first()
    elif counter.last_sequence < last_seq:
        counter.last_sequence = last_seq

    if reserve:
        counter.last_sequence += 1
        db.flush()
        return current_year * 10000 + counter.last_sequence
    else:
        return current_year * 10000 + counter.last_sequence + 1


def create_audit_log(
    db: Session,
    entity_type: str,
    entity_id: int,
    action: str,
    user_name: str,
    details: str,
    old_data: dict = None,
    new_data: dict = None,
) -> AuditLog:
    """Record an action in the system activity monitor."""
    log = AuditLog(
        entity_type=entity_type,
        entity_id=entity_id,
        action=action,
        user_name=user_name or "Staff",
        details=details,
        old_data=json.dumps(old_data) if old_data else "",
        new_data=json.dumps(new_data) if new_data else "",
        timestamp=datetime.now(timezone.utc),
    )
    db.add(log)
    return log


def create_new_bill(db: Session, data: BillCreate) -> Bill:
    """Create a new patient bill, persisting patient info, calculating totals, and creating line items."""
    # 1. Resolve Patient
    patient = None
    if data.patient_id:
        patient = db.query(Patient).filter(Patient.id == data.patient_id).first()
        if not patient:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found.")
    elif data.patient:
        age_display = format_age_display(
            data.patient.age_years, data.patient.age_months, data.patient.age_days
        )
        patient = Patient(
            name=data.patient.name.strip(),
            age_years=data.patient.age_years,
            age_months=data.patient.age_months,
            age_days=data.patient.age_days,
            age_display=age_display,
            gender=data.patient.gender,
            phone=(data.patient.phone or "").strip(),
            address=(data.patient.address or "").strip(),
        )
        db.add(patient)
        db.flush()
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Patient demographics or an existing patient ID is required.",
        )

    # 2. Resolve Doctor
    doctor = db.query(Doctor).filter(Doctor.id == data.doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Referring doctor not found.")

    # 3. Resolve Items and calculate subtotal
    if not data.items:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="At least one test must be billed.")

    test_ids = [item.lab_test_id for item in data.items]
    tests_map = {t.id: t for t in db.query(LabTest).filter(LabTest.id.in_(test_ids)).all()}

    sub_total = 0.0
    bill_items = []
    for item_in in data.items:
        test = tests_map.get(item_in.lab_test_id)
        if not test:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Test with ID {item_in.lab_test_id} not found.",
            )
        rate = item_in.rate if item_in.rate > 0 else test.total_amount
        sub_total += rate
        bill_items.append({
            "lab_test_id": test.id,
            "test_code": test.test_code,
            "test_name": test.test_name,
            "test_class": test.test_class,
            "rate": rate,
        })

    syringe_amount = max(0.0, data.syringe_amount or 0.0)
    discount = max(0.0, data.discount)
    total_amount = max(0.0, (sub_total + syringe_amount) - discount)

    # Tender and change accounting (prevent collections overstatement when tender > total)
    if data.tendered_amount is not None:
        tendered_amount = max(0.0, data.tendered_amount)
    else:
        tendered_amount = max(0.0, data.paid_amount)

    paid_amount = min(tendered_amount, total_amount)
    change_returned = max(0.0, tendered_amount - total_amount)
    due_amount = max(0.0, total_amount - paid_amount)

    bill_status = "Paid" if due_amount == 0 else ("Partial" if paid_amount > 0 else "Due")

    # 4. Resolve Department
    dept_id = data.department_id
    dept_name = (data.department_name or "").strip()
    if dept_id and not dept_name:
        dept = db.query(Department).filter(Department.id == dept_id).first()
        if dept:
            dept_name = dept.name

    # 5. Validate & Resolve Bill Date (strictly past or current date, never future)
    bill_date = None
    if data.bill_date:
        now_utc = datetime.now(timezone.utc)
        b_date = data.bill_date if data.bill_date.tzinfo else data.bill_date.replace(tzinfo=timezone.utc)
        if b_date > now_utc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Bill date cannot be in the future. Strictly past or current dates allowed.",
            )
        bill_date = b_date
    else:
        bill_date = datetime.now(timezone.utc)

    # 6. Generate next annual bill number with concurrency lock
    bill_no = get_next_bill_number(db, reserve=True)

    # 7. Create Bill
    new_bill = Bill(
        bill_no=bill_no,
        patient_id=patient.id,
        doctor_id=doctor.id,
        doctor_name=doctor.name,
        department_id=dept_id,
        department_name=dept_name,
        bill_date=bill_date,
        sub_total=sub_total,
        syringe_amount=syringe_amount,
        discount=discount,
        total_amount=total_amount,
        tendered_amount=tendered_amount,
        paid_amount=paid_amount,
        change_returned=change_returned,
        due_amount=due_amount,
        payment_mode=data.payment_mode,
        status=bill_status,
        is_cancelled=False,
        is_locked=False,
        created_at=bill_date,
    )
    db.add(new_bill)
    db.flush()

    for item_dict in bill_items:
        item = BillItem(
            bill_id=new_bill.id,
            lab_test_id=item_dict["lab_test_id"],
            test_code=item_dict["test_code"],
            test_name=item_dict["test_name"],
            test_class=item_dict["test_class"],
            rate=item_dict["rate"],
        )
        db.add(item)

    # 6. Audit Log
    create_audit_log(
        db=db,
        entity_type="Bill",
        entity_id=new_bill.id,
        action="CREATE",
        user_name=data.user_name,
        details=f"Generated Bill #{new_bill.bill_no} for patient '{patient.name}' with {len(bill_items)} tests. Total: ₹{total_amount:.2f}",
        new_data={
            "bill_no": new_bill.bill_no,
            "patient_name": patient.name,
            "doctor": doctor.name,
            "total": total_amount,
            "paid": paid_amount,
        },
    )

    db.commit()
    db.refresh(new_bill)
    return new_bill


def cancel_bill(db: Session, bill_id: int, data: BillCancelRequest) -> Bill:
    """Cancel an intermediate bill without creating a missing sequence number."""
    bill = db.query(Bill).filter(Bill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bill not found.")

    if bill.is_cancelled:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This bill is already cancelled.")

    # Check if results exist
    existing_result = db.query(LabResult).filter(LabResult.bill_id == bill_id).first()
    if existing_result:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot cancel bill because test results have already been generated. Please delete the results first.",
        )

    old_state = {
        "status": bill.status,
        "total": bill.total_amount,
        "paid": bill.paid_amount,
    }

    # Mark as cancelled and zero financial impact
    bill.is_cancelled = True
    bill.status = "Cancelled"
    bill.cancellation_reason = data.reason.strip()
    bill.cancelled_by = data.user_name
    bill.cancelled_at = datetime.now(timezone.utc)
    bill.sub_total = 0.0
    bill.discount = 0.0
    bill.total_amount = 0.0
    bill.paid_amount = 0.0
    bill.due_amount = 0.0

    create_audit_log(
        db=db,
        entity_type="Bill",
        entity_id=bill.id,
        action="CANCEL",
        user_name=data.user_name,
        details=f"Cancelled Bill #{bill.bill_no}. Reason: {data.reason}",
        old_data=old_state,
        new_data={"status": "Cancelled", "reason": data.reason},
    )

    db.commit()
    db.refresh(bill)
    return bill


def delete_bill(db: Session, bill_id: int, user_name: str = "Staff") -> dict:
    """Delete a bill only if it is the latest bill of the current year (no subsequent bills exist).
    
    If subsequent bills exist, deletion is rejected to prevent missing sequence gaps;
    the caller is instructed to cancel the bill instead.
    """
    bill = db.query(Bill).filter(Bill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bill not found.")

    # Rule: Check if results exist
    existing_result = db.query(LabResult).filter(LabResult.bill_id == bill_id).first()
    if existing_result:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete bill: diagnostic results have already been entered. Delete results first.",
        )

    # Rule: Check if any subsequent bill exists in the same year
    year_prefix = bill.bill_no // 10000
    max_bill_for_year = (
        db.query(func.max(Bill.bill_no))
        .filter(Bill.bill_no >= year_prefix * 10000, Bill.bill_no < (year_prefix + 1) * 10000)
        .scalar()
    )

    if bill.bill_no != max_bill_for_year:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Bill #{bill.bill_no} cannot be hard-deleted because subsequent bills exist (Latest: #{max_bill_for_year}). "
                "Deleting intermediate bills would cause missing sequence gaps. Please use 'Cancel Bill' instead."
            ),
        )

    bill_no = bill.bill_no
    patient_name = bill.patient.name if bill.patient else "Unknown"

    create_audit_log(
        db=db,
        entity_type="Bill",
        entity_id=bill.id,
        action="DELETE",
        user_name=user_name,
        details=f"Permanently deleted latest Bill #{bill_no} for patient '{patient_name}'. Annual counter safely rolled back.",
        old_data={"bill_no": bill_no, "patient_name": patient_name, "total": bill.total_amount},
    )

    # Synchronize annual BillCounter backwards if deleting the latest bill
    counter = db.query(BillCounter).filter(BillCounter.year == year_prefix).with_for_update().first()
    if counter and counter.last_sequence == (bill.bill_no % 10000):
        counter.last_sequence = max(0, counter.last_sequence - 1)
        db.flush()

    db.delete(bill)
    db.commit()
    logger.info(f"Bill #{bill_no} permanently deleted by {user_name}.")
    return {"status": "success", "message": f"Bill #{bill_no} successfully deleted."}


def update_existing_bill(db: Session, bill_id: int, data: BillUpdate) -> Bill:
    """Update an existing bill before diagnostic results are entered."""
    bill = db.query(Bill).filter(Bill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bill not found.")

    if bill.is_cancelled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot edit Bill #{bill.bill_no}: bill is cancelled.",
        )

    # Check if results exist
    existing_result = db.query(LabResult).filter(LabResult.bill_id == bill_id).first()
    if existing_result:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot edit Bill #{bill.bill_no}: diagnostic results have already been generated. Delete results first if you need to alter test selections.",
        )

    old_state = {
        "doctor_name": bill.doctor_name,
        "sub_total": bill.sub_total,
        "total_amount": bill.total_amount,
        "paid_amount": bill.paid_amount,
        "payment_mode": bill.payment_mode,
        "items": [i.test_name for i in bill.items],
    }

    # 1. Update patient if provided
    if data.patient:
        patient = bill.patient
        if patient:
            if data.patient.name:
                patient.name = data.patient.name.strip()
            if data.patient.age_years is not None:
                patient.age_years = data.patient.age_years
            if data.patient.age_months is not None:
                patient.age_months = data.patient.age_months
            if data.patient.age_days is not None:
                patient.age_days = data.patient.age_days
            patient.age_display = format_age_display(patient.age_years, patient.age_months, patient.age_days)
            if data.patient.gender:
                patient.gender = data.patient.gender
            if data.patient.phone is not None:
                patient.phone = data.patient.phone.strip()
            if data.patient.address is not None:
                patient.address = data.patient.address.strip()

    # 2. Update doctor if provided
    if data.doctor_id:
        doctor = db.query(Doctor).filter(Doctor.id == data.doctor_id).first()
        if not doctor:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Referring doctor not found.")
        bill.doctor_id = doctor.id
        bill.doctor_name = doctor.name

    # 3. Update department if provided
    if data.department_id is not None:
        bill.department_id = data.department_id
        if data.department_name:
            bill.department_name = data.department_name.strip()
        elif data.department_id:
            dept = db.query(Department).filter(Department.id == data.department_id).first()
            if dept:
                bill.department_name = dept.name
        else:
            bill.department_name = ""

    # 4. Update bill date if provided
    if data.bill_date:
        now_utc = datetime.now(timezone.utc)
        b_date = data.bill_date if data.bill_date.tzinfo else data.bill_date.replace(tzinfo=timezone.utc)
        if b_date > now_utc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Bill date cannot be in the future. Strictly past or current dates allowed.",
            )
        bill.bill_date = b_date
        bill.created_at = b_date

    # 5. Update items if provided
    if data.items is not None:
        if len(data.items) == 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="At least one test must be billed.")
        # Remove existing items
        db.query(BillItem).filter(BillItem.bill_id == bill.id).delete()
        test_ids = [item.lab_test_id for item in data.items]
        tests_map = {t.id: t for t in db.query(LabTest).filter(LabTest.id.in_(test_ids)).all()}
        sub_total = 0.0
        for item_in in data.items:
            test = tests_map.get(item_in.lab_test_id)
            if not test:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Test {item_in.lab_test_id} not found.")
            rate = item_in.rate if item_in.rate > 0 else test.total_amount
            sub_total += rate
            new_item = BillItem(
                bill_id=bill.id,
                lab_test_id=test.id,
                test_code=test.test_code,
                test_name=test.test_name,
                test_class=test.test_class,
                rate=rate,
            )
            db.add(new_item)
        bill.sub_total = sub_total

    # 6. Update financial calculations with tender/change capping
    if data.syringe_amount is not None:
        bill.syringe_amount = max(0.0, data.syringe_amount)
    if data.discount is not None:
        bill.discount = max(0.0, data.discount)

    bill.total_amount = max(0.0, (bill.sub_total + bill.syringe_amount) - bill.discount)

    if data.tendered_amount is not None or data.paid_amount is not None:
        tendered = max(0.0, data.tendered_amount if data.tendered_amount is not None else data.paid_amount)
        bill.tendered_amount = tendered
        bill.paid_amount = min(tendered, bill.total_amount)
        bill.change_returned = max(0.0, tendered - bill.total_amount)
        bill.due_amount = max(0.0, bill.total_amount - bill.paid_amount)
        bill.status = "Paid" if bill.due_amount == 0 else ("Partial" if bill.paid_amount > 0 else "Due")

    if data.payment_mode:
        bill.payment_mode = data.payment_mode

    bill.updated_at = datetime.now(timezone.utc)

    # 7. Audit log
    create_audit_log(
        db=db,
        entity_type="Bill",
        entity_id=bill.id,
        action="UPDATE",
        user_name=data.user_name,
        details=f"Updated Bill #{bill.bill_no}",
        old_data=old_state,
        new_data={
            "doctor_name": bill.doctor_name,
            "sub_total": bill.sub_total,
            "total_amount": bill.total_amount,
            "paid_amount": bill.paid_amount,
            "payment_mode": bill.payment_mode,
        },
    )

    db.commit()
    db.refresh(bill)
    return bill

