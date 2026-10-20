"""Pydantic schemas for Laboratory Reminders, Events, and QC/EQAS Tasks."""

from datetime import date, datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict


class LabReminderBase(BaseModel):
    title: str
    category: str = "QC / EQAS"
    description: Optional[str] = None
    due_date: date
    priority: str = "Medium"  # Low, Medium, High, Urgent
    recurrence: str = "None"  # None, Daily, Weekly, Monthly, Quarterly, Yearly
    assigned_to: Optional[str] = None
    notify_days_before: int = 3
    notes: Optional[str] = None


class LabReminderCreate(LabReminderBase):
    pass


class LabReminderUpdate(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    due_date: Optional[date] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    recurrence: Optional[str] = None
    assigned_to: Optional[str] = None
    notify_days_before: Optional[int] = None
    notes: Optional[str] = None
    completed_by: Optional[str] = None


class LabReminderStatusUpdate(BaseModel):
    status: str  # Pending, In Progress, Completed, Dismissed
    completed_by: Optional[str] = None
    notes: Optional[str] = None


class LabReminderOut(LabReminderBase):
    id: int
    status: str
    completed_at: Optional[datetime] = None
    completed_by: Optional[str] = None
    days_until_due: int
    is_overdue: bool
    is_due_today: bool
    is_alert_active: bool
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class DashboardAlertsOut(BaseModel):
    overdue_count: int
    due_today_count: int
    upcoming_count: int
    total_active_alerts: int
    alerts: List[LabReminderOut]

    model_config = ConfigDict(from_attributes=True)
