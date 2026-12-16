"""Patient database model for BetterLab.

Stores demographic information for patients undergoing laboratory diagnostic testing,
with granular support for adult and pediatric age units (Years, Months, Days).
"""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime
from sqlalchemy.orm import relationship
from app.db.session import Base


class Patient(Base):
    """Patient database model.

    Attributes:
        id (int): Primary key.
        name (str): Patient's full legal name (required).
        age_years (int): Age in years.
        age_months (int): Age in months (crucial for infants/pediatric cases).
        age_days (int): Age in days (crucial for newborns).
        age_display (str): Standardized formatted age (e.g. '34 Y', '3 M', '12 D').
        gender (str): Biological gender ('Male', 'Female', 'Other').
        phone (str, optional): Primary contact number for SMS/WhatsApp reports.
        address (str, optional): Residential or contact address.
        created_at (datetime): Record creation timestamp.
        updated_at (datetime): Record last update timestamp.
    """

    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False, index=True)
    age_years = Column(Integer, default=0, nullable=False)
    age_months = Column(Integer, default=0, nullable=False)
    age_days = Column(Integer, default=0, nullable=False)
    age_display = Column(String(50), default="", nullable=False)
    gender = Column(String(20), default="Female", nullable=False)
    phone = Column(String(50), nullable=True, index=True)
    address = Column(String(255), nullable=True, default="")
    blood_group = Column(String(20), nullable=True, default="")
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

    bills = relationship("Bill", back_populates="patient", cascade="all, delete-orphan")
    results = relationship("LabResult", back_populates="patient", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<Patient(id={self.id}, name='{self.name}', age='{self.age_display}', phone='{self.phone}')>"
