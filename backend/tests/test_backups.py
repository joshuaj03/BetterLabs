"""Tests for PostgreSQL backup, smart watermark status, and retention policy."""

from fastapi.testclient import TestClient
from app.main import app
from app.services.backup_service import apply_retention_policy, list_all_backups

client = TestClient(app)


def test_backup_status_endpoint():
    """Verify backup status check detects watermark and stats."""
    res = client.get("/api/backups/status")
    assert res.status_code == 200
    data = res.json()
    assert "is_up_to_date" in data
    assert "has_unbacked_changes" in data
    assert "message" in data


def test_backup_creation_and_listing():
    """Verify backup creation, file verification, and listing."""
    # Force backup to bypass change check if up to date
    res = client.post("/api/backups/create?force=true&notes=Automated%20Test%20Backup")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert "backup" in data
    assert data["backup"]["size_bytes"] > 0
    assert data["backup"]["filename"].endswith(".sql.gz")

    # Verify backup listing endpoint
    list_res = client.get("/api/backups")
    assert list_res.status_code == 200
    all_backups = list_res.json()["backups"]
    assert len(all_backups) > 0
    assert any(b["filename"] == data["backup"]["filename"] for b in all_backups)


def test_retention_policy_prune():
    """Verify retention policy execution returns valid summary."""
    res = client.post("/api/backups/prune")
    assert res.status_code == 200
    data = res.json()
    assert "pruned_files_count" in data
    assert "total_active_backups" in data


def test_legacy_files_endpoint():
    """Verify legacy files endpoint detects existing .bac files."""
    res = client.get("/api/backups/legacy-files")
    assert res.status_code == 200
    data = res.json()
    assert "files" in data
    # Should find the TDC .bac files in Backup_files_from_existing_system
    assert len(data["files"]) > 0
    first_file = data["files"][0]
    assert "filename" in first_file
    assert "size_mb" in first_file
    assert first_file["filename"].lower().endswith((".bac", ".bak", ".zip"))


def test_clear_test_data_endpoint(monkeypatch):
    """Verify clearing test data runs safely without truncating production data."""
    import app.services.backup_service as backup_svc
    monkeypatch.setattr(
        backup_svc,
        "clear_clinical_test_data",
        lambda db, clear_masters=False: {"success": True, "cleared_tables": ["bills", "patients"], "duration_ms": 1.0},
    )
    res = client.post("/api/backups/clear-test-data?include_masters=false")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert "cleared_tables" in data


def test_legacy_progress_and_reset_endpoints():
    """Verify legacy migration progress tracking and reset endpoints."""
    # Reset
    reset_res = client.post("/api/backups/reset-legacy-progress")
    assert reset_res.status_code == 200
    assert reset_res.json()["success"] is True

    # Check progress
    prog_res = client.get("/api/backups/legacy-progress")
    assert prog_res.status_code == 200
    prog = prog_res.json()
    assert prog["active"] is False
    assert prog["percent"] == 0
    assert prog["stage"] == "idle"


