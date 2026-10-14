"""Pydantic schemas for Patient demographics.

Supports granular age tracking in years, months, and days for adult, pediatric,
and neonatal diagnostic testing.
"""

from typing import Optional
from datetime import datetime
from pydantic import BaseModel, Field


def format_age_display(years: int, months: int, days: int) -> str:
    """Format granular age components into clinical notation.
    
    Examples:
        - 34 years -> '34 Y'
        - 0 years, 4 months -> '4 M'
        - 0 years, 0 months, 15 days -> '15 D'
        - 2 years, 3 months -> '2 Y 3 M'
    """
    parts = []
    if years > 0:
        parts.append(f"{years} Y")
    if months > 0:
        parts.append(f"{months} M")
    if days > 0 and (years == 0 or months == 0):
        parts.append(f"{days} D")
    return " ".join(parts) if parts else "0 Y"


class PatientBase(BaseModel):
    """Base schema for patient demographics."""
    name: str = Field(..., min_length=1, max_length=150, description="Full name of patient")
    age_years: int = Field(default=0, ge=0, le=130, description="Age in years")
    age_months: int = Field(default=0, ge=0, le=11, description="Age in months")
    age_days: int = Field(default=0, ge=0, le=31, description="Age in days")
    gender: str = Field(default="Female", description="Gender ('Male', 'Female', 'Other')")
    phone: Optional[str] = Field(default="", max_length=50, description="Contact phone or mobile number")
    address: Optional[str] = Field(default="", max_length=255, description="Residential address")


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


class PatientOut(PatientBase):
    """Schema for patient responses."""
    id: int
    age_display: str
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
