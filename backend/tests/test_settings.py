"""Unit tests for Lab Settings endpoints."""

import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_get_and_update_settings():
    # 1. Fetch current settings
    res = client.get("/api/settings")
    assert res.status_code == 200
    data = res.json()
    assert "company_name" in data
    assert "short_name" in data

    # 2. Update company name and storage path
    update_payload = {
        "company_name": "TDC Medical Laboratory Test",
        "short_name": "TDCTEST",
        "tagline": "Advanced Clinical Diagnostics",
        "telephone": "0484-998877",
        "mobile": "9876543210",
        "registration_no": "KL/M/9999/2026",
        "backup_storage_path": "C:\\BetterLab_Backups",
        "secondary_backup_path": "D:\\MirrorBackups",
        "secondary_backup_enabled": True,
        "retention_daily_days": 45,
        "retention_quarterly_count": 8,
        "retention_auto_prune": True,
        "google_drive_folder": "G:\\My Drive\\TDC_Backups",
        "google_drive_enabled": True,
        "google_drive_auth_email": "admin@tdclab.com",
    }
    update_res = client.put("/api/settings", json=update_payload)
    assert update_res.status_code == 200
    updated = update_res.json()
    assert updated["company_name"] == "TDC Medical Laboratory Test"
    assert updated["short_name"] == "TDCTEST"
    assert updated["telephone"] == "0484-998877"
    assert updated["mobile"] == "9876543210"
    assert updated["registration_no"] == "KL/M/9999/2026"
    assert updated["secondary_backup_path"] == "D:\\MirrorBackups"
    assert updated["secondary_backup_enabled"] is True
    assert updated["retention_daily_days"] == 45
    assert updated["retention_quarterly_count"] == 8
    assert updated["google_drive_auth_email"] == "admin@tdclab.com"
    assert updated["google_drive_enabled"] is True

    # 3. Google drive auth endpoint
    auth_res = client.post("/api/settings/google-drive-auth?email=testlab%40gmail.com&action=connect")
    assert auth_res.status_code == 200
    assert auth_res.json()["success"] is True

    # Disconnect
    disc_res = client.post("/api/settings/google-drive-auth?email=testlab%40gmail.com&action=disconnect")
    assert disc_res.status_code == 200
    assert disc_res.json()["setting"]["google_drive_enabled"] is False

    # 4. Folder browsing endpoint
    browse_res = client.get("/api/settings/list-folders")
    assert browse_res.status_code == 200
    browse_data = browse_res.json()
    assert "current_path" in browse_data
    assert "drives" in browse_data
    assert isinstance(browse_data["folders"], list)

    # 5. Revert back to TDC defaults
    client.put("/api/settings", json={
        "company_name": "TDC Medical Laboratory",
        "short_name": "TDC",
        "backup_storage_path": "",
        "secondary_backup_path": "",
        "secondary_backup_enabled": False,
        "google_drive_enabled": False,
    })

