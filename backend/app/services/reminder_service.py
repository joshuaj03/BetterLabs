"""Service for Laboratory Reminders, Events, and Quality Control (QC/EQAS) Tasks."""

from datetime import date, datetime, timezone, timedelta
from typing import Optional, List, Dict, Any
from sqlalchemy.orm import Session
from sqlalchemy import desc, asc, or_

from app.models.reminder import LabReminder
from app.models.audit_log import AuditLog
from app.schemas.reminder import LabReminderCreate, LabReminderUpdate, LabReminderOut, DashboardAlertsOut


def _calculate_next_date(curr_date: date, recurrence: str) -> date:
    """Calculate the next scheduled occurrence based on recurrence pattern."""
    rec = (recurrence or "None").lower()
    if rec == "daily":
        return curr_date + timedelta(days=1)
    elif rec == "weekly":
        return curr_date + timedelta(weeks=1)
    elif rec == "monthly":
        # Add 1 month safely
        year = curr_date.year + (curr_date.month // 12)
        month = (curr_date.month % 12) + 1
        day = min(curr_date.day, 28)  # safe day for all months
        return date(year, month, day)
    elif rec == "quarterly":
        # Add 3 months safely
        month = curr_date.month + 3
        year = curr_date.year + (month - 1) // 12
        month = ((month - 1) % 12) + 1
        day = min(curr_date.day, 28)
        return date(year, month, day)
    elif rec == "yearly":
        return date(curr_date.year + 1, curr_date.month, curr_date.day)
    return curr_date


def _enrich_reminder_dict(r: LabReminder, today: date) -> Dict[str, Any]:
    """Calculate dynamic countdown and urgency states for a reminder."""
    days_until_due = (r.due_date - today).days
    is_completed = r.status in ["Completed", "Dismissed"]
    is_overdue = (not is_completed) and (days_until_due < 0)
    is_due_today = (not is_completed) and (days_until_due == 0)
    is_alert_active = (not is_completed) and (days_until_due <= r.notify_days_before)

    return {
        "id": r.id,
        "title": r.title,
        "category": r.category,
        "description": r.description or "",
        "due_date": r.due_date,
        "priority": r.priority,
        "status": r.status,
        "recurrence": r.recurrence,
        "assigned_to": r.assigned_to or "",
        "notify_days_before": r.notify_days_before,
        "completed_at": r.completed_at,
        "completed_by": r.completed_by or "",
        "notes": r.notes or "",
        "days_until_due": days_until_due,
        "is_overdue": is_overdue,
        "is_due_today": is_due_today,
        "is_alert_active": is_alert_active,
        "created_at": r.created_at,
        "updated_at": r.updated_at,
    }


def seed_default_reminders_if_empty(db: Session) -> None:
    """Pre-populate default laboratory quality control, equipment AMC, and licensing reminders."""
    count = db.query(LabReminder).count()
    if count > 0:
        return

    today = date.today()
    # 20th of current month for CMC EQAS
    cmc_due = date(today.year, today.month, 20)
    if cmc_due < today:
        # If 20th has passed, schedule for next month
        cmc_due = _calculate_next_date(cmc_due, "monthly")

    defaults = [
        LabReminder(
            title="CMC Vellore EQAS — Monthly Clinical Biochemistry Sample Analysis & Portal Submission",
            category="QC / EQAS",
            description="Process lyophilized control sera on semi-auto analyzer, enter results on CMC CMC-EQAS web portal before 20th 5:00 PM.",
            due_date=cmc_due,
            priority="Urgent",
            status="Pending",
            recurrence="Monthly",
            assigned_to="Lab In-Charge",
            notify_days_before=6,
        ),
        LabReminder(
            title="Hematology 3-Part Cell Counter (Sysmex/Mindray) Monthly Aperture & Chamber Bleach Cleaning",
            category="Equipment Maintenance",
            description="Execute automated de-proteinization, bleach probe wipe, and background count verification (<0.3 WBC, <10 RBC, <10 PLT).",
            due_date=today + timedelta(days=4),
            priority="Medium",
            status="Pending",
            recurrence="Monthly",
            assigned_to="Duty Technician",
            notify_days_before=3,
        ),
        LabReminder(
            title="Biochemistry Semi-Auto Analyzer Quarterly Lamp & Optical Filter Calibration Check",
            category="Calibration",
            description="Check absorbance linearity with potassium dichromate standard and halogen lamp voltage stability.",
            due_date=today + timedelta(days=12),
            priority="Medium",
            status="Pending",
            recurrence="Quarterly",
            assigned_to="Erba / Roche Service Engineer",
            notify_days_before=7,
        ),
        LabReminder(
            title="Biomedical Waste Disposal Manifest & Logbook Weekly Verification",
            category="Statutory / License",
            description="Reconcile barcoded yellow/red/blue/white bag weights with Common Bio-medical Waste Treatment Facility (CBWTF) receipt.",
            due_date=today + timedelta(days=2),
            priority="High",
            status="Pending",
            recurrence="Weekly",
            assigned_to="Senior Technician",
            notify_days_before=2,
        ),
        LabReminder(
            title="Reagent Inventory & Critical Stock Expiry Audit",
            category="Reagents & Stock",
            description="Verify buffer pH, inspect glucose/lipid kit expiry dates, and review refrigerated control stock.",
            due_date=today + timedelta(days=7),
            priority="Medium",
            status="Pending",
            recurrence="Monthly",
            assigned_to="Store In-Charge",
            notify_days_before=3,
        ),
    ]

    db.add_all(defaults)
    db.commit()


def get_reminders(
    db: Session,
    category: Optional[str] = None,
    status: Optional[str] = None,
    priority: Optional[str] = None,
    search: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Retrieve laboratory reminders and events filtered by criteria with dynamic urgency states."""
    seed_default_reminders_if_empty(db)

    query = db.query(LabReminder)

    if category and category != "All":
        query = query.filter(LabReminder.category == category)
    if status and status != "All":
        query = query.filter(LabReminder.status == status)
    if priority and priority != "All":
        query = query.filter(LabReminder.priority == priority)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                LabReminder.title.ilike(term),
                LabReminder.description.ilike(term),
                LabReminder.assigned_to.ilike(term),
            )
        )

    # Sort: pending first, then by due_date ascending
    reminders = query.order_by(
        asc(LabReminder.status == "Completed"),
        asc(LabReminder.status == "Dismissed"),
        asc(LabReminder.due_date),
    ).all()

    today = date.today()
    return [_enrich_reminder_dict(r, today) for r in reminders]


def get_dashboard_alerts(db: Session) -> Dict[str, Any]:
    """Retrieve active alert items for the main Dashboard with urgency breakdown."""
    seed_default_reminders_if_empty(db)

    today = date.today()
    active_reminders = (
        db.query(LabReminder)
        .filter(LabReminder.status.in_(["Pending", "In Progress"]))
        .order_by(asc(LabReminder.due_date))
        .all()
    )

    enriched_alerts = []
    overdue_count = 0
    due_today_count = 0
    upcoming_count = 0

    for r in active_reminders:
        item = _enrich_reminder_dict(r, today)
        if item["is_alert_active"]:
            enriched_alerts.append(item)
            if item["is_overdue"]:
                overdue_count += 1
            elif item["is_due_today"]:
                due_today_count += 1
            else:
                upcoming_count += 1

    # Sort alerts: Overdue first, Due today second, Upcoming third
    enriched_alerts.sort(key=lambda x: (not x["is_overdue"], not x["is_due_today"], x["due_date"]))

    return {
        "overdue_count": overdue_count,
        "due_today_count": due_today_count,
        "upcoming_count": upcoming_count,
        "total_active_alerts": len(enriched_alerts),
        "alerts": enriched_alerts,
    }


def create_reminder(db: Session, data: LabReminderCreate) -> Dict[str, Any]:
    """Create a new operational task or reminder."""
    reminder = LabReminder(
        title=data.title.strip(),
        category=data.category,
        description=data.description.strip() if data.description else "",
        due_date=data.due_date,
        priority=data.priority,
        status="Pending",
        recurrence=data.recurrence,
        assigned_to=data.assigned_to.strip() if data.assigned_to else "",
        notify_days_before=data.notify_days_before,
        notes=data.notes.strip() if data.notes else "",
    )
    db.add(reminder)
    db.commit()
    db.refresh(reminder)

    # Log audit event
    try:
        log = AuditLog(
            event_type="CREATE",
            entity_type="LabReminder",
            entity_id=reminder.id,
            description=f"Created reminder '{reminder.title}' due {reminder.due_date}",
            staff_name=reminder.assigned_to or "Staff",
        )
        db.add(log)
        db.commit()
    except Exception:
        pass

    return _enrich_reminder_dict(reminder, date.today())


def update_reminder(db: Session, reminder_id: int, data: LabReminderUpdate) -> Optional[Dict[str, Any]]:
    """Update reminder properties."""
    reminder = db.query(LabReminder).filter(LabReminder.id == reminder_id).first()
    if not reminder:
        return None

    update_dict = data.model_dump(exclude_unset=True)
    for field, val in update_dict.items():
        setattr(reminder, field, val)

    if data.status == "Completed" and not reminder.completed_at:
        reminder.completed_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(reminder)
    return _enrich_reminder_dict(reminder, date.today())


def update_reminder_status(
    db: Session,
    reminder_id: int,
    status: str,
    completed_by: Optional[str] = None,
    notes: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    """Mark reminder status and automatically spawn next recurrence if recurring."""
    reminder = db.query(LabReminder).filter(LabReminder.id == reminder_id).first()
    if not reminder:
        return None

    old_status = reminder.status
    reminder.status = status
    if notes:
        reminder.notes = notes

    if status == "Completed":
        reminder.completed_at = datetime.now(timezone.utc)
        if completed_by:
            reminder.completed_by = completed_by

        # If recurring task, schedule the next cycle
        if reminder.recurrence and reminder.recurrence != "None":
            next_due = _calculate_next_date(reminder.due_date, reminder.recurrence)
            next_task = LabReminder(
                title=reminder.title,
                category=reminder.category,
                description=reminder.description,
                due_date=next_due,
                priority=reminder.priority,
                status="Pending",
                recurrence=reminder.recurrence,
                assigned_to=reminder.assigned_to,
                notify_days_before=reminder.notify_days_before,
                notes=f"Auto-generated recurring cycle following completion of task #{reminder.id}.",
            )
            db.add(next_task)

    db.commit()
    db.refresh(reminder)

    # Log audit event
    try:
        log = AuditLog(
            event_type="UPDATE_STATUS",
            entity_type="LabReminder",
            entity_id=reminder.id,
            description=f"Reminder #{reminder.id} status changed from '{old_status}' to '{status}'",
            staff_name=completed_by or "Staff",
        )
        db.add(log)
        db.commit()
    except Exception:
        pass

    return _enrich_reminder_dict(reminder, date.today())


def delete_reminder(db: Session, reminder_id: int) -> bool:
    """Delete a reminder item."""
    reminder = db.query(LabReminder).filter(LabReminder.id == reminder_id).first()
    if not reminder:
        return False

    db.delete(reminder)
    db.commit()
    return True
