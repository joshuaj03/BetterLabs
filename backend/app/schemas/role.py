"""Pydantic schemas for User Roles and Profile Management."""

from typing import Optional
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


class RoleBase(BaseModel):
    """Base attributes for a laboratory user role."""
    name: str = Field(..., min_length=1, max_length=100, description="Role display name (e.g. Administrator, Duty Staff)")
    code: str = Field(..., min_length=1, max_length=50, description="Unique code (e.g. ADMIN, STAFF, TECH)")
    description: Optional[str] = Field(default="", max_length=255)
    requires_password: bool = Field(default=False, description="Whether switching to this role requires a password")
    can_view_financials: bool = Field(default=False, description="Can view unmasked rates, gross, and net collections")
    can_modify_settings: bool = Field(default=False, description="Can alter clinic master settings and templates")
    can_manage_backups: bool = Field(default=False, description="Can trigger, download, or restore database backups")
    can_delete_bills: bool = Field(default=False, description="Can hard-delete latest sequential bills")
    avatar_color: str = Field(default="#0284c7", max_length=30, description="Hex color for profile DP avatar")
    avatar_initials: str = Field(default="UR", max_length=10, description="1-2 character initials for profile DP avatar")


class RoleCreate(RoleBase):
    """Schema for registering a new role in Settings."""
    password: Optional[str] = Field(default=None, description="Optional custom password if requires_password is True")


class RoleUpdate(BaseModel):
    """Schema for modifying an existing role."""
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    description: Optional[str] = Field(default=None, max_length=255)
    requires_password: Optional[bool] = None
    password: Optional[str] = None
    can_view_financials: Optional[bool] = None
    can_modify_settings: Optional[bool] = None
    can_manage_backups: Optional[bool] = None
    can_delete_bills: Optional[bool] = None
    avatar_color: Optional[str] = None
    avatar_initials: Optional[str] = None


class RoleOut(RoleBase):
    """Schema for role response representation (excludes password hash)."""
    id: int
    is_system: bool = False
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class RoleSwitchRequest(BaseModel):
    """Schema for switching active profile from top-right DP."""
    role_id: int
    passcode: Optional[str] = None


class RoleSwitchResponse(BaseModel):
    """Response returned upon switching active profile."""
    success: bool
    role: RoleOut
    token: Optional[str] = None
    is_admin: bool = False
    message: str = "Profile switched successfully"

    model_config = ConfigDict(from_attributes=True)
