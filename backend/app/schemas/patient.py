"""Pydantic schemas for Patient demographics.

Supports granular age tracking in years, months, and days for adult, pediatric,
and neonatal diagnostic testing.
"""

from typing import Optional
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


def format_age_display(years: int, months: int, days: int) -> str:
    """Format granular age components into clinical notation with full words.
    
    Examples:
        - 34 years -> '34 Years'
        - 0 years, 4 months -> '4 Months'
        - 0 years, 0 months, 15 days -> '15 Days'
        - 2 years, 3 months -> '2 Years 3 Months'
    """
    parts = []
    if years and years > 0:
        parts.append(f"{years} {'Year' if years == 1 else 'Years'}")
    if months and months > 0:
        parts.append(f"{months} {'Month' if months == 1 else 'Months'}")
    if days and days > 0:
        parts.append(f"{days} {'Day' if days == 1 else 'Days'}")
    return " ".join(parts) if parts else ""


class PatientBase(BaseModel):
    """Base schema for patient demographics."""
    name: str = Field(..., min_length=1, max_length=150, description="Full name of patient")
    age_years: int = Field(default=0, ge=0, le=130, description="Age in years")
    age_months: int = Field(default=0, ge=0, le=11, description="Age in months")
    age_days: int = Field(default=0, ge=0, le=31, description="Age in days")
    gender: str = Field(default="Female", description="Gender ('Male', 'Female', 'Other')")
    phone: Optional[str] = Field(default="", max_length=50, description="Contact phone or mobile number")
    address: Optional[str] = Field(default="", max_length=255, description="Residential address")
    blood_group: Optional[str] = Field(default="", max_length=20, description="Patient blood group (e.g. A+, B+, O+, AB-)")


class PatientCreate(PatientBase):
    """Schema for registering a patient during billing."""
    pass


class PatientUpdate(BaseModel):
    """Schema for updating patient demographic details."""
    name: Optional[str] = Field(default=None, min_length=1, max_length=150)
    age_years: Optional[int] = Field(default=None, ge=0)
    age_months: Optional[int] = Field(default=None, ge=0)
    age_days: Optional[int] = Field(default=None, ge=0)
    gender: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    blood_group: Optional[str] = None


class PatientOut(PatientBase):
    """Schema for patient responses."""
    id: int
    age_display: str
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
