"""Laboratory Result API endpoints for BetterLab.

Handles diagnostic observation entry, report drafting, abnormal highlighting,
print locking, and result revisions.
"""

import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.db.session import get_db
from app.models.result import LabResult
from app.models.bill import Bill
from app.schemas.result import LabResultOut, LabResultSaveRequest
from app.schemas.bill import BillOut
from app.services.result_service import (
    get_or_create_result_for_bill,
    save_result_data,
    mark_result_as_printed,
    delete_result_report,
    get_results_list,
    get_pending_result_bills,
)

logger = logging.getLogger("betterlab.results")
router = APIRouter()


def format_result_out(result: LabResult) -> dict:
    """Format LabResult model into response schema."""
    bill = result.bill
    patient = result.patient
    return {
        "id": result.id,
        "bill_id": result.bill_id,
        "bill_no": bill.bill_no if bill else 0,
        "patient": patient,
        "doctor_name": bill.doctor_name if bill else "",
        "status": result.status,
        "is_locked": result.is_locked,
        "printed_at": result.printed_at,
        "printed_by": result.printed_by,
        "technician_name": result.technician_name or "",
        "printed_departments": result.printed_departments or "",
        "culture_specimen": result.culture_specimen or "",
        "culture_growth": result.culture_growth or "",
        "culture_colony_count": result.culture_colony_count or "",
        "culture_organism_1": result.culture_organism_1 or "",
        "culture_organism_2": result.culture_organism_2 or "",
        "culture_organism_3": result.culture_organism_3 or "",
        "received_at": bill.created_at if bill else result.created_at,
        "notes": result.notes or "",
        "items": [
            {
                "id": item.id,
                "lab_test_id": item.lab_test_id,
                "test_name": item.lab_test.test_name if item.lab_test else "",
                "department_id": item.lab_test.department_id if item.lab_test else None,
                "department_name": item.lab_test.department.name if (item.lab_test and item.lab_test.department) else "General",
                "parameter_id": item.parameter_id,
                "parameter_name": item.parameter_name,
                "unit": item.unit or "",
                "ref_range": item.ref_range or "",
                "result_value": item.result_value or "",
                "is_abnormal": item.is_abnormal,
                "is_locked": item.is_locked,
                "remarks": item.remarks or "",
            }
            for item in result.items
        ],
        "sensitivities": [
            {
                "id": s.id,
                "order_idx": s.order_idx,
                "antibiotic_name": s.antibiotic_name,
                "sensitivity_pattern_1": s.sensitivity_pattern_1 or "",
                "sensitivity_pattern_2": s.sensitivity_pattern_2 or "",
                "sensitivity_pattern_3": s.sensitivity_pattern_3 or "",
                "zone_of_inhibition_1": s.zone_of_inhibition_1 or "",
                "zone_of_inhibition_2": s.zone_of_inhibition_2 or "",
                "zone_of_inhibition_3": s.zone_of_inhibition_3 or "",
                "diameter_s": s.diameter_s or "",
                "diameter_ms": s.diameter_ms or "",
                "diameter_r": s.diameter_r or "",
            }
            for s in (result.sensitivities or [])
        ],
        "bill_date": bill.bill_date if bill else None,
        "created_at": result.created_at,
        "updated_at": result.updated_at,
    }


@router.get("", response_model=List[LabResultOut])
def get_results_endpoint(
    response: Response,
    search: Optional[str] = Query(None, description="Search by bill number, patient name, doctor, or phone"),
    status: Optional[str] = Query(None, description="Filter by status ('Draft', 'Completed', 'Printed')"),
    from_date: Optional[str] = Query(None, description="Filter from result or bill date (YYYY-MM-DD or ISO)"),
    to_date: Optional[str] = Query(None, description="Filter to result or bill date (YYYY-MM-DD or ISO)"),
    limit: int = Query(100, ge=1, le=10000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    """Retrieve list of laboratory results for Result Registry and Management with date filtering."""
    results, total_count = get_results_list(
        db, search=search, status=status, from_date=from_date, to_date=to_date, limit=limit, offset=offset
    )
    response.headers["X-Total-Count"] = str(total_count)
    return [format_result_out(r) for r in results]


@router.get("/pending-bills", response_model=List[BillOut])
def get_pending_bills_endpoint(
    response: Response,
    search: Optional[str] = Query(None, description="Search pending bills"),
    from_date: Optional[str] = Query(None, description="Filter from bill date (YYYY-MM-DD or ISO)"),
    to_date: Optional[str] = Query(None, description="Filter to bill date (YYYY-MM-DD or ISO)"),
    limit: int = Query(100, ge=1, le=5000),
    db: Session = Depends(get_db),
):
    """Retrieve bills that either have no result entered yet or have pending/draft results."""
    bills, total_count = get_pending_result_bills(db, search=search, from_date=from_date, to_date=to_date, limit=limit)
    response.headers["X-Total-Count"] = str(total_count)
    return bills


@router.get("/bill/{bill_id}", response_model=LabResultOut)
def get_result_for_bill(bill_id: int, db: Session = Depends(get_db)):
    """Retrieve existing diagnostic result for a bill, or automatically generate
    a blank entry template populated with all parameters from billed tests.
    """
    result = get_or_create_result_for_bill(db, bill_id)
    return format_result_out(result)


@router.post("/bill/{bill_id}", response_model=LabResultOut)
def save_result_endpoint(
    bill_id: int,
    data: LabResultSaveRequest,
    db: Session = Depends(get_db),
):
    """Save or revise diagnostic test observations and flags."""
    result = save_result_data(db, bill_id, data)
    return format_result_out(result)


@router.post("/{result_id}/print", response_model=LabResultOut)
def print_result_endpoint(
    result_id: int,
    user_name: str = Query("Staff", description="User authorizing print"),
    department: Optional[str] = Query(None, description="Specific department to print and lock"),
    db: Session = Depends(get_db),
):
    """Mark a result report (or specific department) as printed, locking it against unauthorized edits."""
    result = mark_result_as_printed(db, result_id, user_name, department=department)
    return format_result_out(result)


@router.delete("/{result_id}")
def delete_result_endpoint(
    result_id: int,
    user_name: str = Query("Staff", description="User deleting report"),
    db: Session = Depends(get_db),
) -> dict:
    """Delete a result report. Unlocks the parent bill so test selections can be edited."""
    return delete_result_report(db, result_id, user_name)
