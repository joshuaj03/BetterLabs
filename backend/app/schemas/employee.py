"""Pydantic schemas for Employee/Technician directory."""

from typing import Optional
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


class EmployeeBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=150, description="Full name of staff member")
    designation: str = Field(default="Lab Technician", max_length=100, description="Job title / role")
    phone: Optional[str] = Field(default="", max_length=50, description="Contact phone number")
    dob: Optional[str] = Field(default="", max_length=50, description="Date of birth (YYYY-MM-DD or string)")
    date_of_joining: Optional[str] = Field(default="", max_length=50, description="Date of joining (YYYY-MM-DD)")
    is_active: bool = Field(default=True, description="Active status")


class EmployeeCreate(EmployeeBase):
    pass


class EmployeeUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=150)
    designation: Optional[str] = Field(default=None, max_length=100)
    phone: Optional[str] = Field(default=None, max_length=50)
    dob: Optional[str] = Field(default=None, max_length=50)
    date_of_joining: Optional[str] = Field(default=None, max_length=50)
    is_active: Optional[bool] = Field(default=None)


class EmployeeOut(EmployeeBase):
    id: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
