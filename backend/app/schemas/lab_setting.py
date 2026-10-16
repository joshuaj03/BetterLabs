"""Pydantic schemas for Laboratory and Company Settings."""

from typing import Optional
from datetime import datetime
from pydantic import BaseModel, ConfigDict


class LabSettingBase(BaseModel):
    company_name: str = "TDC Medical Laboratory"
    short_name: str = "TDC"
    tagline: Optional[str] = "Clinical Diagnostic Laboratory"
    address: Optional[str] = "Thonniyakavu, N. Paravur, Ernakulam, Kerala"
    phone: Optional[str] = "0484-2445566, 9447112233"
    email: Optional[str] = "tdclab@gmail.com"
    license_no: Optional[str] = "KL/M/1234/2020"
    logo_svg: Optional[str] = ""
    logo_url: Optional[str] = ""
    report_header_text: Optional[str] = "TDC Medical Laboratory • Clinical Diagnostics"
    report_footer_text: Optional[str] = "Computer Generated Diagnostic Report. Please correlate clinically."
    backup_storage_path: Optional[str] = ""
    google_drive_folder: Optional[str] = "TDC_Medical_Laboratory_Backups"
    google_drive_enabled: bool = False
    google_drive_auth_email: Optional[str] = ""


class LabSettingUpdate(BaseModel):
    company_name: Optional[str] = None
    short_name: Optional[str] = None
    tagline: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    license_no: Optional[str] = None
    logo_svg: Optional[str] = None
    logo_url: Optional[str] = None
    report_header_text: Optional[str] = None
    report_footer_text: Optional[str] = None
    backup_storage_path: Optional[str] = None
    google_drive_folder: Optional[str] = None
    google_drive_enabled: Optional[bool] = None
    google_drive_auth_email: Optional[str] = None


class LabSettingOut(LabSettingBase):
    id: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
