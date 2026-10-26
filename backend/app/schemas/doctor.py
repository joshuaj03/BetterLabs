"""Pydantic schemas for Doctor entity.

Provides request validation, data serialization, and response schemas
for referring doctors and clinics.
"""

from typing import Optional
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


class DoctorBase(BaseModel):
    """Base schema for Doctor attributes."""
    name: str = Field(..., min_length=1, max_length=150, description="Full name of the doctor (required)")
    department: Optional[str] = Field(default="", max_length=100, description="Medical department or specialization")
    hospital: Optional[str] = Field(default="", max_length=200, description="Affiliated clinic or hospital name")
    phone: Optional[str] = Field(default="", max_length=50, description="Contact phone or mobile number")
    is_active: bool = Field(default=True, description="Active status for billing selection")


class DoctorCreate(DoctorBase):
    """Schema for creating a new doctor record."""
    pass


class DoctorUpdate(BaseModel):
    """Schema for updating an existing doctor record."""
    name: Optional[str] = Field(default=None, min_length=1, max_length=150)
    department: Optional[str] = Field(default=None, max_length=100)
    hospital: Optional[str] = Field(default=None, max_length=200)
    phone: Optional[str] = Field(default=None, max_length=50)
    is_active: Optional[bool] = None


class DoctorOut(DoctorBase):
    """Schema for returning doctor details in API responses."""
    id: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
