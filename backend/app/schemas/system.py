"""Pydantic schemas for System Health, Updates, and Versioning."""

from typing import Optional
from pydantic import BaseModel, ConfigDict


class SystemVersionInfo(BaseModel):
    current_version: str
    latest_version: str
    has_update: bool
    release_name: Optional[str] = None
    release_notes: Optional[str] = None
    published_at: Optional[str] = None
    download_url: Optional[str] = None
    html_url: Optional[str] = None
    checked_at: str
    status: str  # 'up-to-date', 'update-available', 'offline-error'
    message: str

    model_config = ConfigDict(from_attributes=True)


class ApplyUpdateRequest(BaseModel):
    download_url: Optional[str] = None
    target_version: Optional[str] = None
    version: Optional[str] = None


class ApplyUpdateResponse(BaseModel):
    success: bool
    message: str
    restart_required: bool
    downloaded_path: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)
