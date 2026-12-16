"""Laboratory and Company Profile Settings Model for BetterLab.

Stores facility information, branding, report letterhead headers/footers,
and backup storage configuration.
"""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime
from app.db.session import Base


class LabSetting(Base):
    """Laboratory and Company Master Settings."""

    __tablename__ = "lab_settings"

    id = Column(Integer, primary_key=True, index=True)
    company_name = Column(String(200), default="TDC Medical Laboratory", nullable=False)
    short_name = Column(String(50), default="TDC", nullable=False)
    tagline = Column(String(255), default="Clinical Diagnostic Laboratory", nullable=True)
    address = Column(Text, default="Thonniyakavu, N. Paravur, Ernakulam, Kerala", nullable=True)
    phone = Column(String(100), default="0484-2445566, 9447112233", nullable=True)
    telephone = Column(String(100), default="0484-2445566", nullable=True)
    mobile = Column(String(100), default="9447112233", nullable=True)
    email = Column(String(100), default="tdclab@gmail.com", nullable=True)
    license_no = Column(String(100), default="KL/M/1234/2020", nullable=True)
    registration_no = Column(String(100), default="KL/M/1234/2020", nullable=True)
    logo_svg = Column(Text, nullable=True, default="")
    logo_url = Column(Text, nullable=True, default="")
    report_header_text = Column(Text, nullable=True, default="TDC Medical Laboratory • Clinical Diagnostics")
    report_footer_text = Column(Text, nullable=True, default="Computer Generated Diagnostic Report. Please correlate clinically.")

    # Storage and Cloud Backup Settings
    backup_storage_path = Column(String(255), nullable=True, default="")
    secondary_backup_path = Column(String(255), nullable=True, default="")
    secondary_backup_enabled = Column(Boolean, default=False, nullable=False)
    google_drive_folder = Column(String(255), nullable=True, default="TDC_Medical_Laboratory_Backups")
    google_drive_enabled = Column(Boolean, default=False, nullable=False)
    google_drive_auth_email = Column(String(150), nullable=True, default="")

    # Retention Policy Settings
    retention_daily_days = Column(Integer, default=30, nullable=False)
    retention_quarterly_count = Column(Integer, default=4, nullable=False)
    retention_auto_prune = Column(Boolean, default=True, nullable=False)

    # Daily Schedule Settings
    daily_backup_time = Column(String(10), default="20:00", nullable=True)
    daily_backup_auto_prompt = Column(Boolean, default=True, nullable=False)

    created_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    def __repr__(self) -> str:
        return f"<LabSetting(id={self.id}, name='{self.company_name}', short='{self.short_name}')>"
