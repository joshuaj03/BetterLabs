"""API endpoints for Multi-Profile Roles and Google/Gmail-style Account Switching."""

import logging
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.role import RoleProfile
from app.models.lab_setting import LabSetting
from app.core.config import settings
from app.core.security import (
    get_current_admin,
    create_admin_token,
    hash_password,
    verify_password,
)
from app.schemas.role import (
    RoleOut,
    RoleCreate,
    RoleUpdate,
    RoleSwitchRequest,
    RoleSwitchResponse,
)

logger = logging.getLogger("betterlab.roles")
router = APIRouter()

DEFAULT_ROLES = [
    {
        "code": "ADMIN",
        "name": "Administrator",
        "description": "Full laboratory control, master settings, database backups, and unmasked financials.",
        "requires_password": True,
        "password_hash": hash_password(settings.ADMIN_PASSCODE),
        "can_view_financials": True,
        "can_modify_settings": True,
        "can_manage_backups": True,
        "can_delete_bills": True,
        "is_system": True,
        "avatar_color": "#0284c7",
        "avatar_initials": "AD",
    },
    {
        "code": "STAFF",
        "name": "Duty Staff (Reception)",
        "description": "Standard registration, patient booking, sample collection, and receipt printing with masked financials.",
        "requires_password": False,
        "can_view_financials": False,
        "can_modify_settings": False,
        "can_manage_backups": False,
        "can_delete_bills": False,
        "is_system": True,
        "avatar_color": "#64748b",
        "avatar_initials": "ST",
    },
    {
        "code": "TECH",
        "name": "Lab Technician",
        "description": "Diagnostic findings entry, abnormal flagging, and culture sensitivity observations.",
        "requires_password": False,
        "can_view_financials": False,
        "can_modify_settings": False,
        "can_manage_backups": False,
        "can_delete_bills": False,
        "is_system": False,
        "avatar_color": "#059669",
        "avatar_initials": "LT",
    },
    {
        "code": "PATHOLOGIST",
        "name": "Pathologist / Consultant",
        "description": "Clinical diagnosis, test results verification, and final report sign-off.",
        "requires_password": False,
        "can_view_financials": False,
        "can_modify_settings": False,
        "can_manage_backups": False,
        "can_delete_bills": False,
        "is_system": False,
        "avatar_color": "#7c3aed",
        "avatar_initials": "PT",
    },
]


def ensure_default_roles(db: Session) -> List[RoleProfile]:
    """Ensure standard system roles exist in the database."""
    existing = db.query(RoleProfile).all()
    if existing:
        # Ensure ADMIN role has valid password_hash set
        for r in existing:
            if r.code == "ADMIN" and not r.password_hash:
                r.password_hash = hash_password(settings.ADMIN_PASSCODE)
                db.commit()
                db.refresh(r)
        return existing

    created = []
    for r in DEFAULT_ROLES:
        role = RoleProfile(**r)
        db.add(role)
        created.append(role)
    db.commit()
    for role in created:
        db.refresh(role)
    return created


@router.get("", response_model=List[RoleOut])
def list_roles(db: Session = Depends(get_db)) -> List[RoleProfile]:
    """List all available roles and profiles for profile switching."""
    roles = db.query(RoleProfile).order_by(RoleProfile.id.asc()).all()
    if not roles:
        roles = ensure_default_roles(db)
    else:
        # Verify ADMIN role has default password hash
        admin_role = next((r for r in roles if r.code == "ADMIN"), None)
        if admin_role and not admin_role.password_hash:
            admin_role.password_hash = hash_password(settings.ADMIN_PASSCODE)
            db.commit()
            db.refresh(admin_role)
    return roles


@router.post("/switch", response_model=RoleSwitchResponse)
def switch_profile(payload: RoleSwitchRequest, db: Session = Depends(get_db)) -> RoleSwitchResponse:
    """Switch active profile from top-right avatar menu.
    
    If the target profile requires a password, verifies provided passcode against
    master admin passcode or role password.
    """
    role = db.query(RoleProfile).filter(RoleProfile.id == payload.role_id).first()
    if not role:
        # Fallback: check if defaults need to be seeded or match by code
        roles = ensure_default_roles(db)
        role = next((r for r in roles if r.id == payload.role_id or r.code == "ADMIN"), None)
        if not role:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Role not found.")

    token = None
    is_admin = role.can_view_financials or role.code == "ADMIN"

    if role.requires_password:
        passcode = (payload.passcode or "").strip()
        if not passcode:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Password authentication required to switch to '{role.name}'.",
            )

        matched = False
        # 1. Master admin passcode (e.g. settings.ADMIN_PASSCODE = 'tdcadmin2026')
        if passcode == settings.ADMIN_PASSCODE:
            matched = True
        # 2. Check against role password_hash if configured
        elif role.password_hash and verify_password(passcode, role.password_hash):
            matched = True
        # 3. Check against custom passcode in lab_setting if attribute exists
        else:
            lab_setting = db.query(LabSetting).first()
            custom_code = getattr(lab_setting, "admin_passcode", None) if lab_setting else None
            if custom_code and passcode == custom_code:
                matched = True

        if not matched:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Incorrect password for '{role.name}'. Access denied.",
            )

        # Issue bearer token if user role has administrative permissions
        if is_admin:
            token = create_admin_token()

    return RoleSwitchResponse(
        success=True,
        role=RoleOut.model_validate(role),
        token=token,
        is_admin=is_admin,
        message=f"Active profile switched to {role.name}",
    )


@router.post("", response_model=RoleOut)
def create_role(
    payload: RoleCreate,
    _admin: bool = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> RoleProfile:
    """Create a new role/profile in settings (requires Administrator)."""
    # Check duplicate code or name
    existing_code = db.query(RoleProfile).filter(RoleProfile.code == payload.code.upper().strip()).first()
    if existing_code:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Role code '{payload.code}' already exists.")

    existing_name = db.query(RoleProfile).filter(RoleProfile.name == payload.name.strip()).first()
    if existing_name:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Role name '{payload.name}' already exists.")

    password_hash = hash_password(payload.password.strip()) if payload.password and payload.password.strip() else None

    new_role = RoleProfile(
        name=payload.name.strip(),
        code=payload.code.upper().strip(),
        description=(payload.description or "").strip(),
        requires_password=payload.requires_password,
        password_hash=password_hash,
        can_view_financials=payload.can_view_financials,
        can_modify_settings=payload.can_modify_settings,
        can_manage_backups=payload.can_manage_backups,
        can_delete_bills=payload.can_delete_bills,
        is_system=False,
        avatar_color=payload.avatar_color or "#0284c7",
        avatar_initials=(payload.avatar_initials or payload.name[:2]).upper(),
    )
    db.add(new_role)
    db.commit()
    db.refresh(new_role)
    return new_role


@router.put("/{role_id}", response_model=RoleOut)
def update_role(
    role_id: int,
    payload: RoleUpdate,
    _admin: bool = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> RoleProfile:
    """Update role details or permissions (requires Administrator)."""
    role = db.query(RoleProfile).filter(RoleProfile.id == role_id).first()
    if not role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Role not found.")

    if payload.name is not None and payload.name.strip():
        # Check duplicate name
        existing_name = db.query(RoleProfile).filter(RoleProfile.name == payload.name.strip(), RoleProfile.id != role.id).first()
        if existing_name:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Role name '{payload.name}' already taken.")
        role.name = payload.name.strip()

    if payload.description is not None:
        role.description = payload.description.strip()

    # System administrator role must always require password and have full permissions
    if role.code == "ADMIN":
        role.requires_password = True
        role.can_view_financials = True
        role.can_modify_settings = True
        role.can_manage_backups = True
        role.can_delete_bills = True
    else:
        if payload.requires_password is not None:
            role.requires_password = payload.requires_password
        if payload.can_view_financials is not None:
            role.can_view_financials = payload.can_view_financials
        if payload.can_modify_settings is not None:
            role.can_modify_settings = payload.can_modify_settings
        if payload.can_manage_backups is not None:
            role.can_manage_backups = payload.can_manage_backups
        if payload.can_delete_bills is not None:
            role.can_delete_bills = payload.can_delete_bills

    if payload.password is not None and payload.password.strip():
        role.password_hash = hash_password(payload.password.strip())

    if payload.avatar_color:
        role.avatar_color = payload.avatar_color
    if payload.avatar_initials:
        role.avatar_initials = payload.avatar_initials.upper()

    db.commit()
    db.refresh(role)
    return role


@router.delete("/{role_id}")
def delete_role(
    role_id: int,
    _admin: bool = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    """Delete a custom role (system roles cannot be deleted)."""
    role = db.query(RoleProfile).filter(RoleProfile.id == role_id).first()
    if not role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Role not found.")

    if role.is_system or role.code in ["ADMIN", "STAFF"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="System core roles cannot be deleted.",
        )

    db.delete(role)
    db.commit()
    return {"status": "success", "message": f"Role '{role.name}' deleted successfully."}
