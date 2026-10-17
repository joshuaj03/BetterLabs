"""Bill API endpoints for BetterLab.

Handles patient billing, rapid checkout, sequential bill numbering, cancellation,
and integrity-protected deletions.
"""

import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session
from sqlalchemy import desc, or_, cast, String

from app.db.session import get_db
from app.models.bill import Bill
from app.models.patient import Patient
from app.schemas.bill import BillOut, BillCreate, BillUpdate, BillCancelRequest
from app.services.bill_service import (
    create_new_bill,
    update_existing_bill,
    cancel_bill,
    delete_bill,
    get_next_bill_number,
)

logger = logging.getLogger("betterlab.billing")
router = APIRouter()


@router.get("/next-number")
def get_next_number_preview(db: Session = Depends(get_db)) -> dict:
    """Preview the next sequential bill number for reception billing display."""
    next_num = get_next_bill_number(db)
    return {"next_bill_no": next_num}


from datetime import datetime, time


@router.get("", response_model=List[BillOut])
def get_bills(
    response: Response,
    search: Optional[str] = Query(None, description="Search by bill number, patient name, doctor, or phone"),
    status: Optional[str] = Query(None, description="Filter by status ('Paid', 'Partial', 'Due', 'Cancelled')"),
    include_cancelled: bool = Query(True, description="Include cancelled bills"),
    from_date: Optional[str] = Query(None, description="Filter from bill date (YYYY-MM-DD or ISO)"),
    to_date: Optional[str] = Query(None, description="Filter to bill date (YYYY-MM-DD or ISO)"),
    limit: int = Query(50, ge=1, le=10000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
) -> List[Bill]:
    """Retrieve laboratory bills with search, status filtering, date range filtering, and pagination."""
    query = db.query(Bill).join(Patient, Bill.patient_id == Patient.id)

    if not include_cancelled:
        query = query.filter(Bill.is_cancelled == False)

    if status:
        query = query.filter(Bill.status == status)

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
    response.headers["X-Total-Count"] = str(total_count)

    # Sorted by date & time descending (most recent clinical date & creation first, then sequential bill_no)
    bills = query.order_by(desc(Bill.bill_date), desc(Bill.created_at), desc(Bill.bill_no)).offset(offset).limit(limit).all()
    return bills


@router.get("/{bill_id}", response_model=BillOut)
def get_bill(bill_id: int, db: Session = Depends(get_db)) -> Bill:
    """Retrieve full bill details, line items, and patient demographics."""
    bill = db.query(Bill).filter(Bill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bill not found.")
    return bill


@router.post("", response_model=BillOut, status_code=status.HTTP_201_CREATED)
def create_bill(data: BillCreate, db: Session = Depends(get_db)) -> Bill:
    """Generate a new patient bill with automatic sequence assignment and audit trail."""
    return create_new_bill(db, data)


@router.put("/{bill_id}", response_model=BillOut)
def update_bill_endpoint(
    bill_id: int,
    data: BillUpdate,
    db: Session = Depends(get_db),
) -> Bill:
    """Update details of an existing generated bill prior to diagnostic result entry."""
    return update_existing_bill(db, bill_id, data)


@router.post("/{bill_id}/cancel", response_model=BillOut)
def cancel_bill_endpoint(
    bill_id: int,
    data: BillCancelRequest,
    db: Session = Depends(get_db),
) -> Bill:
    """Cancel an intermediate bill while preserving the sequential number audit trail."""
    return cancel_bill(db, bill_id, data)


@router.delete("/{bill_id}")
def delete_bill_endpoint(
    bill_id: int,
    user_name: str = Query("Staff", description="User performing deletion"),
    db: Session = Depends(get_db),
) -> dict:
    """Permanently delete a bill only if it is the latest of the current annual sequence."""
    return delete_bill(db, bill_id, user_name)
