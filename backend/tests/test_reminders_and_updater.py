"""Automated tests for Reminders, QC/EQAS Alerts, and In-App Self-Updater."""

from datetime import date, timedelta
from fastapi.testclient import TestClient
from app.models.reminder import LabReminder


def test_get_reminders_and_seed_defaults(client: TestClient, db_session):
    """Test retrieving reminders and auto-seeding standard QC and maintenance tasks."""
    res = client.get("/api/reminders")
    assert res.status_code == 200
    data = res.json()
    assert len(data) >= 5
    
    # Check that CMC EQAS reminder is present
    titles = [r["title"] for r in data]
    assert any("CMC Vellore EQAS" in t for t in titles)
    assert any("Cell Counter" in t for t in titles)


def test_create_custom_event_and_reminder(client: TestClient, db_session):
    """Test creating a custom laboratory event, task, or reminder."""
    payload = {
        "title": "Bio-Rad Liquichek Lipid Control Lot Validation",
        "category": "QC / EQAS",
        "description": "Run level 1 and level 2 controls in triplicate to verify new reagent lot calibration curve.",
        "due_date": (date.today() + timedelta(days=5)).isoformat(),
        "priority": "High",
        "recurrence": "None",
        "assigned_to": "Duty Biochemist",
        "notify_days_before": 4,
        "notes": "Store aliquots at -20°C immediately.",
    }

    res = client.post("/api/reminders", json=payload)
    assert res.status_code == 200
    created = res.json()
    assert created["id"] > 0
    assert created["title"] == payload["title"]
    assert created["priority"] == "High"
    assert created["status"] == "Pending"
    assert created["days_until_due"] == 5


def test_update_reminder_and_status(client: TestClient, db_session):
    """Test modifying reminder details and advancing status."""
    # Create a task
    new_task = LabReminder(
        title="Centrifuge Rotor O-ring Lubrication",
        category="Equipment Maintenance",
        due_date=date.today(),
        priority="Medium",
        status="Pending",
        recurrence="None",
    )
    db_session.add(new_task)
    db_session.commit()
    db_session.refresh(new_task)

    # Update description
    update_res = client.put(f"/api/reminders/{new_task.id}", json={"description": "Use Dow Corning silicone grease."})
    assert update_res.status_code == 200
    assert update_res.json()["description"] == "Use Dow Corning silicone grease."

    # Mark completed
    status_res = client.patch(
        f"/api/reminders/{new_task.id}/status",
        json={"status": "Completed", "completed_by": "Ramesh Tech"},
    )
    assert status_res.status_code == 200
    assert status_res.json()["status"] == "Completed"
    assert status_res.json()["completed_by"] == "Ramesh Tech"


def test_recurring_task_auto_spawns_next_cycle(client: TestClient, db_session):
    """Test that marking a recurring task complete auto-spawns the next cycle."""
    today = date.today()
    recurring_task = LabReminder(
        title="Weekly Water Distillation Plant Cleaning",
        category="Equipment Maintenance",
        due_date=today,
        priority="Medium",
        status="Pending",
        recurrence="Weekly",
        notify_days_before=2,
    )
    db_session.add(recurring_task)
    db_session.commit()
    db_session.refresh(recurring_task)

    # Complete it
    client.patch(
        f"/api/reminders/{recurring_task.id}/status",
        json={"status": "Completed", "completed_by": "Staff"},
    )

    # Next weekly occurrence should have been created (7 days from today)
    next_tasks = db_session.query(LabReminder).filter(
        LabReminder.title == "Weekly Water Distillation Plant Cleaning",
        LabReminder.status == "Pending",
    ).all()
    assert len(next_tasks) >= 1
    next_task = next_tasks[-1]
    assert next_task.due_date == today + timedelta(weeks=1)


def test_dashboard_alerts_endpoint(client: TestClient, db_session):
    """Test dashboard alert countdown aggregator."""
    res = client.get("/api/reminders/alerts")
    assert res.status_code == 200
    data = res.json()
    assert "overdue_count" in data
    assert "due_today_count" in data
    assert "upcoming_count" in data
    assert "total_active_alerts" in data
    assert "alerts" in data
    assert isinstance(data["alerts"], list)


def test_system_check_update_endpoint(client: TestClient):
    """Test in-app self-updater version check endpoint."""
    res = client.get("/api/system/check-update")
    assert res.status_code == 200
    data = res.json()
    assert "current_version" in data
    assert data["current_version"] == "1.0.0"
    assert "latest_version" in data
    assert "has_update" in data
    assert "status" in data
    assert "message" in data


def test_system_apply_update_endpoint(client: TestClient):
    """Test in-app self-updater staging endpoint."""
    res = client.post("/api/system/apply-update", json={"target_version": "1.0.1"})
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["restart_required"] is True
