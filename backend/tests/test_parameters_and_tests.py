"""Unit and integration tests for Test Parameters and Lab Tests API endpoints.

Tests parameter creation, validation, test panel assembly with dynamic rate summation,
and search capabilities.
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


def test_get_departments(client):
    """Verify standard clinical departments are returned."""
    response = client.get("/api/departments")
    assert response.status_code == 200
    depts = response.json()
    assert len(depts) >= 6
    names = [d["name"] for d in depts]
    assert "Biochemistry" in names
    assert "Hematology" in names


def test_create_parameter_success(client):
    """Verify creating a valid test parameter succeeds."""
    depts = client.get("/api/departments").json()
    bio_dept = next(d for d in depts if d["name"] == "Biochemistry")

    suffix = uuid.uuid4().hex[:6].upper()
    payload = {
        "parameter": f"Serum Calcium {suffix}",
        "rate": 130.0,
        "unit": "mg/dl",
        "department_id": bio_dept["id"],
        "ref_range": "8.5 - 10.5 mg/dl",
    }
    response = client.post("/api/parameters", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["parameter"] == payload["parameter"]
    assert data["rate"] == 130.0
    assert data["unit"] == "mg/dl"
    assert data["department_id"] == bio_dept["id"]


def test_create_parameter_duplicate_fails(client):
    """Verify duplicate parameter name in same department fails."""
    depts = client.get("/api/departments").json()
    bio_dept = next(d for d in depts if d["name"] == "Biochemistry")

    suffix = uuid.uuid4().hex[:6].upper()
    payload = {
        "parameter": f"Serum Iron {suffix}",
        "rate": 140.0,
        "unit": "ug/dl",
        "department_id": bio_dept["id"],
    }
    res1 = client.post("/api/parameters", json=payload)
    assert res1.status_code == 200

    res2 = client.post("/api/parameters", json=payload)
    assert res2.status_code == 400
    assert "already exists" in res2.json()["detail"]


def test_create_lab_test_panel_with_auto_rate(client):
    """Verify creating a lab test panel links parameters and auto-calculates sum of rates."""
    depts = client.get("/api/departments").json()
    bio_dept = next(d for d in depts if d["name"] == "Biochemistry")

    p_res = client.get("/api/parameters?department_id=" + str(bio_dept["id"]))
    params = p_res.json()
    param_subset = params[:2]
    param_ids = [p["id"] for p in param_subset]
    expected_sum = sum(p["rate"] for p in param_subset)

    suffix = uuid.uuid4().hex[:4].upper()
    payload = {
        "test_code": f"PNL_{suffix}",
        "test_name": f"Renal Screen {suffix}",
        "department_id": bio_dept["id"],
        "test_class": "Routine test",
        "hide_test_name_in_result": False,
        "total_amount": 0.0,
        "parameter_ids": param_ids,
    }
    response = client.post("/api/tests", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["test_code"] == payload["test_code"]
    assert data["total_amount"] == expected_sum
    assert len(data["parameters"]) == len(param_ids)
