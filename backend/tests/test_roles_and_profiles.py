"""Unit and integration tests for Multi-Profile Roles, Gmail-style Account Switching, and RBAC."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.role import RoleProfile


def test_list_roles_auto_seeds(client: TestClient, db_session: Session):
    """Verify that listing roles automatically seeds default profiles."""
    res = client.get("/api/roles")
    assert res.status_code == 200
    roles = res.json()
    assert len(roles) >= 4
    codes = [r["code"] for r in roles]
    assert "ADMIN" in codes
    assert "STAFF" in codes
    assert "TECH" in codes
    assert "PATHOLOGIST" in codes

    admin_role = next(r for r in roles if r["code"] == "ADMIN")
    assert admin_role["requires_password"] is True
    assert admin_role["can_view_financials"] is True
    assert admin_role["can_modify_settings"] is True

    staff_role = next(r for r in roles if r["code"] == "STAFF")
    assert staff_role["requires_password"] is False
    assert staff_role["can_view_financials"] is False


def test_switch_profile_staff_open_access(client: TestClient):
    """Switching to Staff profile requires no password and disables admin privileges."""
    roles_res = client.get("/api/roles")
    roles = roles_res.json()
    staff_role = next(r for r in roles if r["code"] == "STAFF")

    switch_res = client.post("/api/roles/switch", json={"role_id": staff_role["id"], "passcode": ""})
    assert switch_res.status_code == 200
    data = switch_res.json()
    assert data["success"] is True
    assert data["is_admin"] is False
    assert data["role"]["code"] == "STAFF"
    assert data["token"] is None


def test_switch_profile_admin_password_flow(client: TestClient):
    """Switching to Admin profile strictly enforces password authentication and returns a token."""
    roles_res = client.get("/api/roles")
    roles = roles_res.json()
    admin_role = next(r for r in roles if r["code"] == "ADMIN")

    # 1. Empty passcode returns 401
    bad_res1 = client.post("/api/roles/switch", json={"role_id": admin_role["id"], "passcode": ""})
    assert bad_res1.status_code == 401

    # 2. Incorrect passcode returns 401
    bad_res2 = client.post("/api/roles/switch", json={"role_id": admin_role["id"], "passcode": "wrong_code"})
    assert bad_res2.status_code == 401
    assert "Incorrect password" in bad_res2.json()["detail"]

    # 3. Valid admin passcode returns 200 with Bearer token
    good_res = client.post("/api/roles/switch", json={"role_id": admin_role["id"], "passcode": settings.ADMIN_PASSCODE})
    assert good_res.status_code == 200
    data = good_res.json()
    assert data["success"] is True
    assert data["is_admin"] is True
    assert data["role"]["code"] == "ADMIN"
    assert data["token"] is not None
    assert len(data["token"]) > 20


def test_create_and_manage_custom_role(client: TestClient):
    """Test creating, updating, and deleting custom roles."""
    new_role_payload = {
        "name": "Reception Intern",
        "code": "INTERN",
        "description": "Apprentice receptionist assisting with patient booking",
        "requires_password": False,
        "can_view_financials": False,
        "can_modify_settings": False,
        "can_manage_backups": False,
        "can_delete_bills": False,
        "avatar_color": "#14b8a6",
        "avatar_initials": "RI",
    }

    create_res = client.post("/api/roles", json=new_role_payload)
    assert create_res.status_code == 200
    created = create_res.json()
    role_id = created["id"]
    assert created["name"] == "Reception Intern"
    assert created["code"] == "INTERN"
    assert created["avatar_initials"] == "RI"

    # Update role
    update_res = client.put(f"/api/roles/{role_id}", json={
        "name": "Senior Receptionist",
        "can_view_financials": True,
    })
    assert update_res.status_code == 200
    updated = update_res.json()
    assert updated["name"] == "Senior Receptionist"
    assert updated["can_view_financials"] is True

    # Delete custom role
    del_res = client.delete(f"/api/roles/{role_id}")
    assert del_res.status_code == 200

    # Ensure system roles cannot be deleted
    roles_res = client.get("/api/roles")
    admin_role = next(r for r in roles_res.json() if r["code"] == "ADMIN")
    del_admin_res = client.delete(f"/api/roles/{admin_role['id']}")
    assert del_admin_res.status_code == 400
    assert "System core roles cannot be deleted" in del_admin_res.json()["detail"]
