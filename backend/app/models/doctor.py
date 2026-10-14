"""Doctor database model for BetterLab.

Defines the Doctor entity representing referring medical practitioners, clinics,
and default referral entities (such as SELF).
"""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Boolean, DateTime
from app.db.session import Base


class Doctor(Base):
    """Doctor database model.

    Attributes:
        id (int): Primary key identifier.
        name (str): Full name of the practitioner (required, non-nullable).
        department (str, optional): Medical department or clinical specialization.
        hospital (str, optional): Affiliated hospital, healthcare center, or clinic.
        phone (str, optional): Contact telephone or mobile number.
        is_active (bool): Flag indicating if doctor is currently active for billing.
        created_at (datetime): UTC timestamp of record creation.
        updated_at (datetime): UTC timestamp of last record update.
    """

    __tablename__ = "doctors"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False, index=True)
    department = Column(String(100), nullable=True, default="")
    hospital = Column(String(200), nullable=True, default="")
    phone = Column(String(50), nullable=True, default="")
    is_active = Column(Boolean, default=True, nullable=False)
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
        return f"<Doctor(id={self.id}, name='{self.name}', hospital='{self.hospital}')>"
