"""Employee / Staff database model for BetterLab.

Tracks clinical staff, lab technicians, and pathologists with profiles
for result authorization and technician assignment.
"""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Boolean, DateTime
from app.db.session import Base


class Employee(Base):
    """Staff / Employee database model."""

    __tablename__ = "employees"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False, index=True)
    designation = Column(String(100), default="Lab Technician", nullable=False)
    phone = Column(String(50), nullable=True, default="")
    dob = Column(String(50), nullable=True, default="")  # YYYY-MM-DD or display format
    date_of_joining = Column(String(50), nullable=True, default="")  # YYYY-MM-DD
    is_active = Column(Boolean, default=True, nullable=False, index=True)
    created_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    def __repr__(self) -> str:
        return f"<Employee(id={self.id}, name='{self.name}', designation='{self.designation}')>"
