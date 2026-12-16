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
    telephone: Optional[str] = "0484-2445566"
    mobile: Optional[str] = "9447112233"
    email: Optional[str] = "tdclab@gmail.com"
    license_no: Optional[str] = "KL/M/1234/2020"
    registration_no: Optional[str] = "KL/M/1234/2020"
    logo_svg: Optional[str] = ""
    logo_url: Optional[str] = ""
    report_header_text: Optional[str] = "TDC Medical Laboratory • Clinical Diagnostics"
    report_footer_text: Optional[str] = "Computer Generated Diagnostic Report. Please correlate clinically."
    
    # Primary & Secondary Local Backup Paths
    backup_storage_path: Optional[str] = ""
    secondary_backup_path: Optional[str] = ""
    secondary_backup_enabled: bool = False

    # Google Drive Sync Configuration
    google_drive_folder: Optional[str] = "TDC_Medical_Laboratory_Backups"
    google_drive_enabled: bool = False
    google_drive_auth_email: Optional[str] = ""

    # Retention Policy Settings
    retention_daily_days: int = 30
    retention_quarterly_count: int = 4
    retention_auto_prune: bool = True

    # Daily Schedule Settings
    daily_backup_time: Optional[str] = "20:00"
    daily_backup_auto_prompt: bool = True


class LabSettingUpdate(BaseModel):
    company_name: Optional[str] = None
    short_name: Optional[str] = None
    tagline: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    telephone: Optional[str] = None
    mobile: Optional[str] = None
    email: Optional[str] = None
    license_no: Optional[str] = None
    registration_no: Optional[str] = None
    logo_svg: Optional[str] = None
    logo_url: Optional[str] = None
    report_header_text: Optional[str] = None
    report_footer_text: Optional[str] = None
    backup_storage_path: Optional[str] = None
    secondary_backup_path: Optional[str] = None
    secondary_backup_enabled: Optional[bool] = None
    google_drive_folder: Optional[str] = None
    google_drive_enabled: Optional[bool] = None
    google_drive_auth_email: Optional[str] = None
    retention_daily_days: Optional[int] = None
    retention_quarterly_count: Optional[int] = None
    retention_auto_prune: Optional[bool] = None
    daily_backup_time: Optional[str] = None
    daily_backup_auto_prompt: Optional[bool] = None


class LabSettingOut(LabSettingBase):
    id: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
