"""Pydantic schemas for Laboratory Results.

Handles result entry, parameter findings, abnormal flags, print lock tracking,
and result modification audit requirements.
"""

from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from app.schemas.patient import PatientOut


class LabResultItemUpdate(BaseModel):
    """Schema for recording a single parameter observation."""
    id: Optional[int] = Field(default=None, description="Optional result item primary key")
    lab_test_id: Optional[int] = Field(default=None, description="Optional lab test ID")
    parameter_id: int = Field(..., description="ID of the parameter")
    result_value: str = Field(..., description="Observed result value (e.g. '98', 'Negative')")
    unit: Optional[str] = Field(default=None, description="Optional instance unit override")
    ref_range: Optional[str] = Field(default=None, description="Optional instance reference range override")
    is_abnormal: bool = Field(default=False, description="Flag if value falls outside reference range")
    remarks: Optional[str] = Field(default="", description="Technician remark or comment")


class LabCultureSensitivityItem(BaseModel):
    """Schema for individual antibiotic sensitivity record in Medicines tab."""
    id: Optional[int] = None
    order_idx: int = 0
    antibiotic_name: str = Field(..., description="Antibiotic medicine name")
    sensitivity_pattern_1: Optional[str] = Field(default="", description="Sensitive (S), Resistant (R), Intermediate (MS)")
    sensitivity_pattern_2: Optional[str] = Field(default="", description="Optional second organism pattern")
    sensitivity_pattern_3: Optional[str] = Field(default="", description="Optional third organism pattern")
    zone_of_inhibition_1: Optional[str] = Field(default="", description="Zone of inhibition in mm")
    zone_of_inhibition_2: Optional[str] = Field(default="", description="Zone of inhibition in mm")
    zone_of_inhibition_3: Optional[str] = Field(default="", description="Zone of inhibition in mm")
    diameter_s: Optional[str] = Field(default="", description="CLSI breakpoint diameter for sensitive")
    diameter_ms: Optional[str] = Field(default="", description="CLSI breakpoint diameter for intermediate")
    diameter_r: Optional[str] = Field(default="", description="CLSI breakpoint diameter for resistant")

    model_config = ConfigDict(from_attributes=True)


class LabResultSaveRequest(BaseModel):
    """Schema for saving, updating, or completing test results."""
    items: List[LabResultItemUpdate] = Field(default=[], description="List of parameter findings")
    technician_name: Optional[str] = Field(default=None, description="Staff / technician name")
    notes: Optional[str] = Field(default="", description="Overall report notes")
    status: str = Field(default="Completed", description="'Draft' or 'Completed'")
    user_name: str = Field(default="Staff", description="Technician or pathologist user")
    force_override: bool = Field(default=False, description="True if modifying an already printed/locked report")
    department: Optional[str] = Field(default=None, description="Optional department context for save")
    culture_specimen: Optional[str] = Field(default=None, description="Sample specimen (e.g. Mid-stream Urine, Pus)")
    culture_growth: Optional[str] = Field(default=None, description="Culture growth observation")
    culture_colony_count: Optional[str] = Field(default=None, description="Colony count e.g. >10^5 CFU/mL")
    culture_organism_1: Optional[str] = Field(default=None, description="Primary isolated organism name")
    culture_organism_2: Optional[str] = Field(default=None, description="Secondary isolated organism name")
    culture_organism_3: Optional[str] = Field(default=None, description="Tertiary isolated organism name")
    sensitivities: Optional[List[LabCultureSensitivityItem]] = Field(default=None, description="Antibiotic sensitivity rows")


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

    model_config = ConfigDict(from_attributes=True)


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
    culture_specimen: Optional[str] = ""
    culture_growth: Optional[str] = ""
    culture_colony_count: Optional[str] = ""
    culture_organism_1: Optional[str] = ""
    culture_organism_2: Optional[str] = ""
    culture_organism_3: Optional[str] = ""
    received_at: Optional[datetime] = None
    notes: Optional[str] = None
    items: List[LabResultItemOut] = []
    sensitivities: List[LabCultureSensitivityItem] = []
    bill_date: Optional[datetime] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
