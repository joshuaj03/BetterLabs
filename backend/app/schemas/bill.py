"""Pydantic schemas for Laboratory Billing.

Handles billing requests, itemized line tests, payment mode parsing,
cancellation reason payloads, tender/change accounting, and bill responses.
"""

from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from app.schemas.patient import PatientCreate, PatientUpdate, PatientOut


class BillItemBase(BaseModel):
    """Base schema for test item on a bill."""
    lab_test_id: int = Field(..., description="ID of the selected LabTest")
    rate: float = Field(default=0.0, ge=0, description="Test price charged on bill")


class BillItemCreate(BillItemBase):
    """Schema for adding a test line item to a new bill."""
    pass


class BillItemOut(BillItemBase):
    """Schema for returning line item details."""
    id: int
    test_code: str
    test_name: str
    test_class: str
    rate: float

    model_config = ConfigDict(from_attributes=True)


class BillCreate(BaseModel):
    """Schema for registering a new lab bill."""
    patient_id: Optional[int] = Field(default=None, description="Existing patient ID if returning")
    patient: Optional[PatientCreate] = Field(default=None, description="Patient demographics if new")
    doctor_id: int = Field(..., description="Referring doctor ID (or SELF)")
    department_id: Optional[int] = Field(default=None, description="Department ID")
    department_name: Optional[str] = Field(default="", description="Department Name")
    bill_date: Optional[datetime] = Field(default=None, description="Optional past bill date (strictly no future dates)")
    items: List[BillItemCreate] = Field(..., min_length=1, description="List of lab tests included on bill")
    syringe_amount: float = Field(default=0.0, ge=0, description="Disposable syringe charge in ₹")
    discount: float = Field(default=0.0, ge=0, description="Discount concession in ₹")
    tendered_amount: Optional[float] = Field(default=None, ge=0, description="Cash tendered by patient in ₹")
    paid_amount: float = Field(default=0.0, ge=0, description="Initial payment received")
    payment_mode: str = Field(default="Cash", description="'Cash', 'UPI', 'Card'")
    user_name: str = Field(default="Staff", description="Staff or Admin username creating bill")


class BillUpdate(BaseModel):
    """Schema for updating an existing bill prior to result entry."""
    patient: Optional[PatientUpdate] = None
    doctor_id: Optional[int] = None
    department_id: Optional[int] = None
    department_name: Optional[str] = None
    bill_date: Optional[datetime] = None
    syringe_amount: Optional[float] = Field(default=None, ge=0)
    discount: Optional[float] = Field(default=None, ge=0)
    tendered_amount: Optional[float] = Field(default=None, ge=0)
    paid_amount: Optional[float] = Field(default=None, ge=0)
    payment_mode: Optional[str] = None
    items: Optional[List[BillItemCreate]] = None
    user_name: str = Field(default="Staff", description="Username performing update")


class BillCancelRequest(BaseModel):
    """Schema for cancelling an intermediate bill without breaking sequential numbering."""
    reason: str = Field(..., min_length=3, description="Audit reason for cancellation")
    user_name: str = Field(default="Staff", description="Staff or Admin authorizing cancellation")


class BillOut(BaseModel):
    """Schema for bill representation in API responses."""
    id: int
    bill_no: int
    patient_id: int
    patient: Optional[PatientOut] = None
    doctor_id: int
    doctor_name: str
    department_id: Optional[int] = None
    department_name: Optional[str] = ""
    bill_date: Optional[datetime] = None
    sub_total: float
    syringe_amount: float = 0.0
    discount: float
    total_amount: float
    tendered_amount: float = 0.0
    paid_amount: float
    change_returned: float = 0.0
    due_amount: float
    payment_mode: str
    status: str
    is_cancelled: bool
    cancellation_reason: Optional[str] = None
    is_locked: bool
    items: List[BillItemOut] = []
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
