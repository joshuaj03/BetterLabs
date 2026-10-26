"""Bill and BillItem database models for BetterLab.

Enforces financial integrity, annual sequence resets (e.g. 20260001),
cancellation preservation to prevent missing sequence numbers, and lock states
when test results are linked.
"""

from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    Integer,
    BigInteger,
    String,
    Float,
    Boolean,
    Text,
    ForeignKey,
    DateTime,
)
from sqlalchemy.orm import relationship
from app.db.session import Base


class Bill(Base):
    """Laboratory Bill model.

    Attributes:
        id (int): Primary key.
        bill_no (int): Unique annual integer sequence (e.g. 20260001).
        patient_id (int): Foreign key to the registered patient.
        doctor_id (int): Foreign key to the referring doctor (or SELF).
        doctor_name (str): Cached referring practitioner name.
        sub_total (float): Gross total before discount.
        discount (float): Discount concession applied (₹).
        total_amount (float): Net payable amount after discount.
        paid_amount (float): Amount received from patient.
        due_amount (float): Outstanding balance / credit amount.
        payment_mode (str): 'Cash', 'UPI (GPay/PhonePe)', 'Card', or 'Due / Credit'.
        status (str): Current billing state ('Active', 'Cancelled', 'Paid', 'Partial', 'Due').
        is_cancelled (bool): True if bill was cancelled rather than deleted.
        cancellation_reason (str, optional): Clinical or administrative audit reason.
        cancelled_at (datetime, optional): Timestamp of cancellation.
        cancelled_by (str, optional): User who authorized cancellation.
        is_locked (bool): True if test results have been entered, locking bill edits.
        created_at (datetime): Timestamp of initial billing.
        updated_at (datetime): Timestamp of latest modification.
    """

    __tablename__ = "bills"

    id = Column(Integer, primary_key=True, index=True)
    bill_no = Column(BigInteger, unique=True, nullable=False, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="RESTRICT"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("doctors.id", ondelete="RESTRICT"), nullable=False)
    doctor_name = Column(String(150), default="SELF", nullable=False)

    sub_total = Column(Float, default=0.0, nullable=False)
    syringe_amount = Column(Float, default=0.0, nullable=False)
    discount = Column(Float, default=0.0, nullable=False)
    total_amount = Column(Float, default=0.0, nullable=False)
    tendered_amount = Column(Float, default=0.0, nullable=False)
    paid_amount = Column(Float, default=0.0, nullable=False)
    change_returned = Column(Float, default=0.0, nullable=False)
    due_amount = Column(Float, default=0.0, nullable=False)

    department_id = Column(Integer, ForeignKey("departments.id", ondelete="SET NULL"), nullable=True)
    department_name = Column(String(100), nullable=True, default="")
    bill_date = Column(DateTime, nullable=True)

    payment_mode = Column(String(50), default="Cash", nullable=False)
    status = Column(String(30), default="Paid", nullable=False)  # Paid | Partial | Due | Cancelled
    is_cancelled = Column(Boolean, default=False, nullable=False, index=True)
    cancellation_reason = Column(Text, nullable=True, default="")
    cancelled_at = Column(DateTime, nullable=True)
    cancelled_by = Column(String(100), nullable=True, default="")

    is_locked = Column(Boolean, default=False, nullable=False)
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

    patient = relationship("Patient", back_populates="bills")
    doctor = relationship("Doctor")
    items = relationship("BillItem", back_populates="bill", cascade="all, delete-orphan")
    results = relationship("LabResult", back_populates="bill", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<Bill(id={self.id}, bill_no={self.bill_no}, total={self.total_amount}, status='{self.status}')>"


class BillItem(Base):
    """Line items for each laboratory test included on a bill."""

    __tablename__ = "bill_items"

    id = Column(Integer, primary_key=True, index=True)
    bill_id = Column(Integer, ForeignKey("bills.id", ondelete="CASCADE"), nullable=False)
    lab_test_id = Column(Integer, ForeignKey("lab_tests.id", ondelete="RESTRICT"), nullable=False)
    test_code = Column(String(50), nullable=False)
    test_name = Column(String(200), nullable=False)
    test_class = Column(String(50), default="Routine test", nullable=False)
    rate = Column(Float, default=0.0, nullable=False)
    created_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    bill = relationship("Bill", back_populates="items")
    lab_test = relationship("LabTest")

    def __repr__(self) -> str:
        return f"<BillItem(id={self.id}, code='{self.test_code}', name='{self.test_name}', rate={self.rate})>"


class BillCounter(Base):
    """Annual sequential bill counter supporting row-level locking for concurrency safety.
    
    Prevents duplicate bill number generation across multiple simultaneous LAN reception workstations.
    """

    __tablename__ = "bill_counters"

    year = Column(Integer, primary_key=True)
    last_sequence = Column(Integer, default=0, nullable=False)
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    def __repr__(self) -> str:
        return f"<BillCounter(year={self.year}, last_sequence={self.last_sequence})>"
