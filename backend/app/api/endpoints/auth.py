from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.security import create_admin_token, get_current_admin, get_optional_admin
from app.db.session import get_db
from app.models.lab_setting import LabSetting

router = APIRouter()


class AdminVerifyRequest(BaseModel):
    passcode: str


class AdminVerifyResponse(BaseModel):
    success: bool
    token: str
    role: str = "admin"
    expires_in_hours: int = 12
    message: str = "Administrator access granted."


@router.post("/verify-admin", response_model=AdminVerifyResponse)
def verify_admin_passcode(payload: AdminVerifyRequest, db: Session = Depends(get_db)):
    """Authenticate staff into Administrator role using laboratory admin passcode."""
    clean_pass = payload.passcode.strip()
    
    # Check against settings / configured passcode
    valid = (clean_pass == settings.ADMIN_PASSCODE)
    
    # Also support custom admin passcode saved in lab_settings if configured
    if not valid:
        lab_setting = db.query(LabSetting).first()
        if lab_setting and hasattr(lab_setting, "admin_passcode") and lab_setting.admin_passcode:
            if clean_pass == lab_setting.admin_passcode:
                valid = True

    if not valid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect Administrator passcode. Access denied.",
        )

    token = create_admin_token(role="admin", hours=12)
    return AdminVerifyResponse(
        success=True,
        token=token,
        role="admin",
        expires_in_hours=12,
        message="Administrator mode verified successfully.",
    )


@router.get("/check-admin")
def check_admin_session(is_admin: bool = Depends(get_optional_admin)):
    """Check whether the active bearer token has valid Administrator privileges."""
    return {"is_admin": is_admin}
