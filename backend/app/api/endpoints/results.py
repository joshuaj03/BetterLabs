"""Laboratory Result API endpoints for BetterLab.

Handles diagnostic observation entry, report drafting, abnormal highlighting,
print locking, and result revisions.
"""

import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.db.session import get_db
from app.models.result import LabResult
from app.models.bill import Bill
from app.schemas.result import LabResultOut, LabResultSaveRequest
from app.services.result_service import (
    get_or_create_result_for_bill,
    save_result_data,
    mark_result_as_printed,
    delete_result_report,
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
        "notes": result.notes or "",
        "items": [
            {
                "id": item.id,
                "lab_test_id": item.lab_test_id,
                "test_name": item.lab_test.test_name if item.lab_test else "",
                "parameter_id": item.parameter_id,
                "parameter_name": item.parameter_name,
                "unit": item.unit or "",
                "ref_range": item.ref_range or "",
                "result_value": item.result_value or "",
                "is_abnormal": item.is_abnormal,
                "remarks": item.remarks or "",
            }
            for item in result.items
        ],
        "created_at": result.created_at,
        "updated_at": result.updated_at,
    }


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
    db: Session = Depends(get_db),
):
    """Mark a result report as printed, locking it against unauthorized edits."""
    result = mark_result_as_printed(db, result_id, user_name)
    return format_result_out(result)


@router.delete("/{result_id}")
def delete_result_endpoint(
    result_id: int,
    user_name: str = Query("Staff", description="User deleting report"),
    db: Session = Depends(get_db),
) -> dict:
    """Delete a result report. Unlocks the parent bill so test selections can be edited."""
    return delete_result_report(db, result_id, user_name)
