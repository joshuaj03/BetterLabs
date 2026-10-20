"""SQLAlchemy model for Laboratory Reminders, Events, and Quality Control (QC/EQAS) Tasks."""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime, Date, Boolean
from app.db.session import Base


class LabReminder(Base):
    """Laboratory Reminders, Quality Control (QC/EQAS) Deadlines, and Operational Tasks."""

    __tablename__ = "lab_reminders"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    title = Column(String(255), nullable=False, index=True)
    category = Column(String(60), nullable=False, default="QC / EQAS", index=True)
    description = Column(Text, nullable=True)
    
    # Target due date for this event / task (YYYY-MM-DD)
    due_date = Column(Date, nullable=False, index=True)
    
    # Priority: Low, Medium, High, Urgent
    priority = Column(String(20), nullable=False, default="Medium")
    
    # Status: Pending, In Progress, Completed, Dismissed
    status = Column(String(20), nullable=False, default="Pending", index=True)
    
    # Recurrence: None, Daily, Weekly, Monthly, Quarterly, Yearly
    recurrence = Column(String(30), nullable=False, default="None")
    
    # Assigned staff member name or technician
    assigned_to = Column(String(100), nullable=True)
    
    # How many days before due date to start showing prominent alert on dashboard
    notify_days_before = Column(Integer, nullable=False, default=3)
    
    completed_at = Column(DateTime(timezone=True), nullable=True)
    completed_by = Column(String(100), nullable=True)
    notes = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    def __repr__(self) -> str:
        return f"<LabReminder(id={self.id}, title='{self.title}', category='{self.category}', due_date={self.due_date}, status='{self.status}')>"
