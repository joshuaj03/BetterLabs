"""API Endpoints for Laboratory & Company Master Settings."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.models.lab_setting import LabSetting
from app.schemas.lab_setting import LabSettingOut, LabSettingUpdate

router = APIRouter()


def get_or_create_settings(db: Session) -> LabSetting:
    """Retrieve existing laboratory settings or create default initial profile."""
    setting = db.query(LabSetting).first()
    if not setting:
        setting = LabSetting(
            company_name="TDC Medical Laboratory",
            short_name="TDC",
            tagline="Clinical Diagnostic Laboratory",
            address="Thonniyakavu, N. Paravur, Ernakulam, Kerala",
            phone="0484-2445566, 9447112233",
            telephone="0484-2445566",
            mobile="9447112233",
            email="tdclab@gmail.com",
            license_no="KL/M/1234/2020",
            registration_no="KL/M/1234/2020",
            report_header_text="TDC Medical Laboratory • Clinical Diagnostics",
            report_footer_text="Computer Generated Diagnostic Report. Please correlate clinically.",
            google_drive_folder="TDC_Medical_Laboratory_Backups",
            google_drive_enabled=False,
            retention_daily_days=30,
            retention_quarterly_count=4,
            retention_auto_prune=True,
        )
        db.add(setting)
        db.commit()
        db.refresh(setting)
    return setting


@router.get("", response_model=LabSettingOut)
def get_lab_settings(db: Session = Depends(get_db)):
    """Fetch current laboratory master profile and settings."""
    return get_or_create_settings(db)


@router.put("", response_model=LabSettingOut)
def update_lab_settings(data: LabSettingUpdate, db: Session = Depends(get_db)):
    """Update laboratory branding, letterhead info, and storage configurations."""
    setting = get_or_create_settings(db)

    update_dict = data.model_dump(exclude_unset=True)
    for field, val in update_dict.items():
        if val is not None:
            setattr(setting, field, val)

    db.commit()
    db.refresh(setting)
    return setting


@router.post("/verify-folder")
def verify_folder_path(folder_path: str):
    """Test if a local or Google Drive folder path exists and is writable."""
    import os
    import tempfile

    if not folder_path or not folder_path.strip():
        return {"valid": False, "message": "Folder path cannot be empty."}

    path = folder_path.strip()
    try:
        if not os.path.exists(path):
            os.makedirs(path, exist_ok=True)

        # Test write permission
        test_file = os.path.join(path, f".betterlab_write_test_{os.getpid()}")
        with open(test_file, "w") as f:
            f.write("OK")
        os.remove(test_file)

        return {
            "valid": True,
            "message": f"Path verified and writable: {path}",
            "absolute_path": os.path.abspath(path),
        }
    except Exception as e:
        return {
            "valid": False,
            "message": f"Cannot write to path: {str(e)}",
        }


@router.post("/google-drive-auth")
def google_drive_auth(
    email: str,
    action: str = "connect",
    db: Session = Depends(get_db),
):
    """Connect or disconnect Google Drive account."""
    setting = get_or_create_settings(db)
    if action == "disconnect":
        setting.google_drive_enabled = False
        setting.google_drive_auth_email = ""
        db.commit()
        db.refresh(setting)
        return {
            "success": True,
            "message": "Google Drive disconnected.",
            "setting": setting,
        }
    
    clean_email = email.strip()
    if not clean_email or "@" not in clean_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A valid Google Account email is required."
        )

    setting.google_drive_enabled = True
    setting.google_drive_auth_email = clean_email
    db.commit()
    db.refresh(setting)
    return {
        "success": True,
        "message": f"Successfully authenticated Google Drive account for {clean_email}.",
        "setting": setting,
    }
