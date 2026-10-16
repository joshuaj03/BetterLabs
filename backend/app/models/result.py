"""Laboratory Result database models for BetterLab.

Tracks patient diagnostic test observations, normal/abnormal clinical flags,
antibiotic sensitivities, and print-lock enforcement.
"""

from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    Integer,
    String,
    Boolean,
    Text,
    ForeignKey,
    DateTime,
)
from sqlalchemy.orm import relationship
from app.db.session import Base


class LabResult(Base):
    """Laboratory test result report associated with a patient bill.

    Attributes:
        id (int): Primary key.
        bill_id (int): Foreign key to the parent bill.
        patient_id (int): Foreign key to patient.
        status (str): 'Draft', 'Completed', or 'Printed'.
        is_locked (bool): Locks edits once result has been printed or exported to PDF.
        printed_at (datetime, optional): Timestamp when result was first printed.
        printed_by (str, optional): User who printed or authorized the report.
        notes (str, optional): Clinical pathologist / technician remarks.
        created_at (datetime): Date of result entry.
        updated_at (datetime): Date of latest revision.
    """

    __tablename__ = "lab_results"

    id = Column(Integer, primary_key=True, index=True)
    bill_id = Column(Integer, ForeignKey("bills.id", ondelete="CASCADE"), nullable=False, unique=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    status = Column(String(30), default="Draft", nullable=False)  # Draft | Completed | Printed
    is_locked = Column(Boolean, default=False, nullable=False, index=True)
    printed_at = Column(DateTime, nullable=True)
    printed_by = Column(String(100), nullable=True, default="")
    technician_name = Column(String(100), nullable=True, default="")
    printed_departments = Column(String(255), nullable=True, default="")
    culture_specimen = Column(String(100), nullable=True, default="")
    culture_growth = Column(Text, nullable=True, default="")
    culture_colony_count = Column(String(100), nullable=True, default="")
    culture_organism_1 = Column(String(150), nullable=True, default="")
    culture_organism_2 = Column(String(150), nullable=True, default="")
    culture_organism_3 = Column(String(150), nullable=True, default="")
    notes = Column(Text, nullable=True, default="")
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

    bill = relationship("Bill", back_populates="results")
    patient = relationship("Patient", back_populates="results")
    items = relationship("LabResultItem", back_populates="result", cascade="all, delete-orphan")
    sensitivities = relationship(
        "LabCultureSensitivity",
        back_populates="result",
        cascade="all, delete-orphan",
        order_by="LabCultureSensitivity.order_idx",
    )

    def __repr__(self) -> str:
        return f"<LabResult(id={self.id}, bill_id={self.bill_id}, status='{self.status}', locked={self.is_locked})>"


class LabCultureSensitivity(Base):
    """Antibiotic sensitivity test record for culture tests (Medicines tab)."""

    __tablename__ = "lab_culture_sensitivities"

    id = Column(Integer, primary_key=True, index=True)
    result_id = Column(Integer, ForeignKey("lab_results.id", ondelete="CASCADE"), nullable=False, index=True)
    order_idx = Column(Integer, default=0, nullable=False)
    antibiotic_name = Column(String(150), nullable=False)
    sensitivity_pattern_1 = Column(String(50), nullable=True, default="")
    sensitivity_pattern_2 = Column(String(50), nullable=True, default="")
    sensitivity_pattern_3 = Column(String(50), nullable=True, default="")
    zone_of_inhibition_1 = Column(String(50), nullable=True, default="")
    zone_of_inhibition_2 = Column(String(50), nullable=True, default="")
    zone_of_inhibition_3 = Column(String(50), nullable=True, default="")
    diameter_s = Column(String(50), nullable=True, default="")
    diameter_ms = Column(String(50), nullable=True, default="")
    diameter_r = Column(String(50), nullable=True, default="")

    result = relationship("LabResult", back_populates="sensitivities")

    def __repr__(self) -> str:
        return f"<LabCultureSensitivity(id={self.id}, antibiotic='{self.antibiotic_name}', pattern1='{self.sensitivity_pattern_1}')>"


class LabResultItem(Base):
    """Individual parameter observation row for a diagnostic test report."""

    __tablename__ = "lab_result_items"

    id = Column(Integer, primary_key=True, index=True)
    result_id = Column(Integer, ForeignKey("lab_results.id", ondelete="CASCADE"), nullable=False)
    lab_test_id = Column(Integer, ForeignKey("lab_tests.id", ondelete="RESTRICT"), nullable=False)
    parameter_id = Column(Integer, ForeignKey("lab_test_parameters.id", ondelete="RESTRICT"), nullable=False)
    parameter_name = Column(String(150), nullable=False)
    unit = Column(String(50), nullable=True, default="")
    ref_range = Column(Text, nullable=True, default="")
    result_value = Column(String(100), nullable=False, default="")
    is_abnormal = Column(Boolean, default=False, nullable=False)
    is_locked = Column(Boolean, default=False, nullable=False)
    remarks = Column(String(200), nullable=True, default="")

    result = relationship("LabResult", back_populates="items")
    lab_test = relationship("LabTest")
    parameter = relationship("LabTestParameter")

    def __repr__(self) -> str:
        return f"<LabResultItem(id={self.id}, param='{self.parameter_name}', val='{self.result_value}', abnormal={self.is_abnormal})>"
