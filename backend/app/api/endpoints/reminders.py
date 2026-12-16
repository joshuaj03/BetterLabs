"""API endpoints for Laboratory Reminders, Events, and Quality Control Tasks."""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.reminder import (
    LabReminderCreate,
    LabReminderUpdate,
    LabReminderStatusUpdate,
    LabReminderOut,
    DashboardAlertsOut,
)
from app.services import reminder_service

router = APIRouter()


@router.get("", response_model=List[LabReminderOut])
def get_reminders(
    category: Optional[str] = Query(None, description="Filter by category"),
    status: Optional[str] = Query(None, description="Filter by status"),
    priority: Optional[str] = Query(None, description="Filter by priority"),
    search: Optional[str] = Query(None, description="Search term in title or description"),
    db: Session = Depends(get_db),
):
    """Retrieve laboratory reminders, QC deadlines, and operational tasks."""
    return reminder_service.get_reminders(
        db=db,
        category=category,
        status=status,
        priority=priority,
        search=search,
    )


@router.get("/alerts", response_model=DashboardAlertsOut)
def get_dashboard_alerts(db: Session = Depends(get_db)):
    """Retrieve urgent and upcoming reminders configured to alert on the Dashboard."""
    return reminder_service.get_dashboard_alerts(db=db)


@router.post("", response_model=LabReminderOut)
def create_reminder(
    payload: LabReminderCreate,
    db: Session = Depends(get_db),
):
    """Create a new event, task, or reminder."""
    return reminder_service.create_reminder(db=db, data=payload)


@router.put("/{reminder_id}", response_model=LabReminderOut)
def update_reminder(
    reminder_id: int,
    payload: LabReminderUpdate,
    db: Session = Depends(get_db),
):
    """Update an existing reminder."""
    updated = reminder_service.update_reminder(db=db, reminder_id=reminder_id, data=payload)
    if not updated:
        raise HTTPException(status_code=404, detail=f"Reminder #{reminder_id} not found.")
    return updated


@router.patch("/{reminder_id}/status", response_model=LabReminderOut)
def update_reminder_status(
    reminder_id: int,
    payload: LabReminderStatusUpdate,
    db: Session = Depends(get_db),
):
    """Update status (e.g. Mark Completed) and auto-advance recurring tasks."""
    updated = reminder_service.update_reminder_status(
        db=db,
        reminder_id=reminder_id,
        status=payload.status,
        completed_by=payload.completed_by,
        notes=payload.notes,
    )
    if not updated:
        raise HTTPException(status_code=404, detail=f"Reminder #{reminder_id} not found.")
    return updated


@router.delete("/{reminder_id}")
def delete_reminder(
    reminder_id: int,
    db: Session = Depends(get_db),
):
    """Delete a reminder item."""
    success = reminder_service.delete_reminder(db=db, reminder_id=reminder_id)
    if not success:
        raise HTTPException(status_code=404, detail=f"Reminder #{reminder_id} not found.")
    return {"success": True, "message": f"Reminder #{reminder_id} deleted."}
