"""Integration and unit tests for Doctor API endpoints.

Tests CRUD operations, duplicate checks, validation, and protection of default records.
"""

import uuid
import pytest
from fastapi.testclient import TestClient
from app.main import app


@pytest.fixture(scope="module")
def client():
    """Create a TestClient with application lifespan active."""
    with TestClient(app) as test_client:
        yield test_client


def test_get_doctors_initial(client):
    """Verify that fetching doctors returns a list and includes the default 'SELF' doctor."""
    response = client.get("/api/doctors")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    names = [doc["name"].upper() for doc in data]
    assert "SELF" in names


def test_create_doctor_success(client):
    """Verify registering a new doctor with valid fields succeeds."""
    unique_suffix = uuid.uuid4().hex[:6].upper()
    payload = {
        "name": f"DR. ANAND MENON {unique_suffix}",
        "department": "General Medicine",
        "hospital": "City Medical Center",
        "phone": "9876543210",
        "is_active": True,
    }
    response = client.post("/api/doctors", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["name"] == payload["name"]
    assert data["department"] == "General Medicine"
    assert data["hospital"] == "City Medical Center"
    assert "id" in data


def test_create_doctor_empty_name_fails(client):
    """Verify that attempting to create a doctor with empty name returns 400 or 422."""
    payload = {
        "name": "   ",
        "department": "Pediatrics",
        "hospital": "Taluk Hospital",
    }
    response = client.post("/api/doctors", json=payload)
    assert response.status_code in [400, 422]


def test_create_doctor_duplicate_fails(client):
    """Verify that attempting to create a duplicate doctor with same name and hospital returns 400."""
    unique_suffix = uuid.uuid4().hex[:6].upper()
    payload = {
        "name": f"DR. TEST DUP {unique_suffix}",
        "department": "Orthopedics",
        "hospital": "Specialty Clinic",
    }
    res1 = client.post("/api/doctors", json=payload)
    assert res1.status_code == 201

    # Second creation must fail with 400
    res2 = client.post("/api/doctors", json=payload)
    assert res2.status_code == 400
    assert "already exists" in res2.json()["detail"]


def test_search_doctors(client):
    """Verify searching doctors by name or hospital returns matching results."""
    unique_suffix = uuid.uuid4().hex[:6].upper()
    doc_name = f"DR. SEARCHABLE {unique_suffix}"
    client.post("/api/doctors", json={
        "name": doc_name,
        "department": "Dermatology",
        "hospital": "Skin Care Clinic",
    })

    response = client.get(f"/api/doctors?search={unique_suffix}")
    assert response.status_code == 200
    data = response.json()
    assert any(unique_suffix in d["name"].upper() for d in data)


def test_update_doctor(client):
    """Verify updating a doctor's department and hospital works correctly."""
    unique_suffix = uuid.uuid4().hex[:6].upper()
    create_res = client.post("/api/doctors", json={
        "name": f"DR. FOR UPDATE {unique_suffix}",
        "department": "ENT",
        "hospital": "Old Clinic",
    })
    assert create_res.status_code == 201
    doc_id = create_res.json()["id"]

    update_res = client.put(f"/api/doctors/{doc_id}", json={
        "hospital": "New Advanced Clinic",
        "department": "Otolaryngology",
    })
    assert update_res.status_code == 200
    updated_data = update_res.json()
    assert updated_data["hospital"] == "New Advanced Clinic"
    assert updated_data["department"] == "Otolaryngology"


def test_delete_doctor(client):
    """Verify deleting a non-default doctor succeeds."""
    unique_suffix = uuid.uuid4().hex[:6].upper()
    create_res = client.post("/api/doctors", json={
        "name": f"DR. FOR DELETION {unique_suffix}",
        "department": "Casualty",
        "hospital": "Temp Clinic",
    })
    assert create_res.status_code == 201
    doc_id = create_res.json()["id"]

    del_res = client.delete(f"/api/doctors/{doc_id}")
    assert del_res.status_code == 200

    get_res = client.get(f"/api/doctors/{doc_id}")
    assert get_res.status_code == 404


def test_cannot_delete_self_doctor(client):
    """Verify that the system protects the default 'SELF' doctor from deletion."""
    docs = client.get("/api/doctors").json()
    self_doc = next(d for d in docs if d["name"].upper() == "SELF")

    del_res = client.delete(f"/api/doctors/{self_doc['id']}")
    assert del_res.status_code == 400
    assert "SELF" in del_res.json()["detail"]
