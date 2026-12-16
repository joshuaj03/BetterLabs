from sqlalchemy import Column, Integer, String, Float, Text, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.db.session import Base

class LabTestParameter(Base):
    __tablename__ = "lab_test_parameters"

    id = Column(Integer, primary_key=True, index=True)
    parameter = Column(String(150), nullable=False, index=True)
    rate = Column(Float, default=0.0, nullable=False)
    unit = Column(String(50), nullable=True, default="")
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=False)
    ref_range = Column(Text, nullable=True, default="")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    department = relationship("Department", back_populates="parameters")
    test_links = relationship("LabTestParameterLink", back_populates="parameter", cascade="all, delete-orphan")
