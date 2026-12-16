"""Integration tests for Employee and Technician directory API."""

import pytest
from fastapi.testclient import TestClient
from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_employee_crud_flow(client):
    """Verify creating, listing, updating, and deleting an employee profile."""
    # 1. List initial employees (should include seeded Sunitha)
    res = client.get("/api/employees")
    assert res.status_code == 200
    emps = res.json()
    assert isinstance(emps, list)
    assert any(e["name"] == "Sunitha" for e in emps)

    # 2. Create new employee with custom designation and date_of_joining
    create_payload = {
        "name": "Reshma K.S.",
        "designation": "Quality Control Officer",
        "phone": "9895112233",
        "dob": "1995-10-14",
        "date_of_joining": "2024-03-01",
        "is_active": True,
    }
    create_res = client.post("/api/employees", json=create_payload)
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["name"] == "Reshma K.S."
    assert created["designation"] == "Quality Control Officer"
    assert created["date_of_joining"] == "2024-03-01"
    emp_id = created["id"]

    # 3. Update employee with custom designation and updated date_of_joining
    update_res = client.put(f"/api/employees/{emp_id}", json={
        "designation": "Chief Lab Biochemist",
        "date_of_joining": "2024-04-01",
        "phone": "9895998877",
    })
    assert update_res.status_code == 200
    updated = update_res.json()
    assert updated["designation"] == "Chief Lab Biochemist"
    assert updated["date_of_joining"] == "2024-04-01"
    assert updated["phone"] == "9895998877"

    # 4. Search employee
    search_res = client.get("/api/employees?search=Reshma")
    assert search_res.status_code == 200
    search_data = search_res.json()
    assert len(search_data) == 1
    assert search_data[0]["id"] == emp_id

    # 5. Delete employee
    del_res = client.delete(f"/api/employees/{emp_id}")
    assert del_res.status_code == 200
    assert "deleted" in del_res.json()["message"]
