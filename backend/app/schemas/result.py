"""Pydantic schemas for Laboratory Results.

Handles result entry, parameter findings, abnormal flags, print lock tracking,
and result modification audit requirements.
"""

from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel, Field
from app.schemas.patient import PatientOut


class LabResultItemUpdate(BaseModel):
    """Schema for recording a single parameter observation."""
    parameter_id: int = Field(..., description="ID of the parameter")
    result_value: str = Field(..., description="Observed result value (e.g. '98', 'Negative')")
    unit: Optional[str] = Field(default=None, description="Optional instance unit override")
    ref_range: Optional[str] = Field(default=None, description="Optional instance reference range override")
    is_abnormal: bool = Field(default=False, description="Flag if value falls outside reference range")
    remarks: Optional[str] = Field(default="", description="Technician remark or comment")


class LabResultSaveRequest(BaseModel):
    """Schema for saving, updating, or completing test results."""
    items: List[LabResultItemUpdate] = Field(..., description="List of parameter findings")
    technician_name: Optional[str] = Field(default=None, description="Staff / technician name")
    notes: Optional[str] = Field(default="", description="Overall report notes")
    status: str = Field(default="Completed", description="'Draft' or 'Completed'")
    user_name: str = Field(default="Staff", description="Technician or pathologist user")
    force_override: bool = Field(default=False, description="True if modifying an already printed/locked report")
    department: Optional[str] = Field(default=None, description="Optional department context for save")


class LabResultItemOut(BaseModel):
    """Schema for returning parameter result rows."""
    id: int
    lab_test_id: int
    test_name: Optional[str] = ""
    department_id: Optional[int] = None
    department_name: Optional[str] = "General"
    parameter_id: int
    parameter_name: str
    unit: str
    ref_range: str
    result_value: str
    is_abnormal: bool
    is_locked: bool = False
    remarks: str

    class Config:
        from_attributes = True


class LabResultOut(BaseModel):
    """Schema for diagnostic laboratory result response."""
    id: int
    bill_id: int
    bill_no: int
    patient: Optional[PatientOut] = None
    doctor_name: Optional[str] = ""
    status: str
    is_locked: bool
    printed_at: Optional[datetime] = None
    printed_by: Optional[str] = None
    technician_name: Optional[str] = None
    printed_departments: Optional[str] = ""
    received_at: Optional[datetime] = None
    notes: Optional[str] = None
    items: List[LabResultItemOut] = []
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
