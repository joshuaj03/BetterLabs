"""Test Culture & Sensitivity (Medicines tab) persistence and report retrieval."""

import pytest
from fastapi.testclient import TestClient
from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_culture_sensitivity_save_and_retrieve(client: TestClient):
    # 1. Fetch available doctor and tests
    docs = client.get("/api/doctors").json()
    doc = docs[0]
    tests = client.get("/api/tests").json()
    test = tests[0]

    # Create a bill
    bill_payload = {
        "patient": {
            "name": "RAJAN CULTURE TEST",
            "age_years": 45,
            "age_months": 0,
            "age_days": 0,
            "gender": "Male",
            "phone": "9447111222",
        },
        "doctor_id": doc["id"],
        "items": [{"lab_test_id": test["id"], "rate": 500.0}],
        "syringe_amount": 0.0,
        "discount": 0.0,
        "paid_amount": 500.0,
        "payment_mode": "Cash",
    }
    bill_res = client.post("/api/bills", json=bill_payload)
    assert bill_res.status_code == 201
    bill = bill_res.json()

    # 2. Fetch template for bill
    res = client.get(f"/api/results/bill/{bill['id']}")
    assert res.status_code == 200
    data = res.json()
    assert data["bill_id"] == bill["id"]
    assert "sensitivities" in data
    assert len(data["sensitivities"]) == 0

    # 3. Save culture and sensitivity data (Medicines tab)
    payload = {
        "items": [],
        "technician_name": "Senior Microbiologist",
        "notes": "Gram Negative Bacilli seen on Gram stain",
        "culture_specimen": "Mid-stream Urine",
        "culture_growth": "Pure growth of Escherichia coli (> 10^5 CFU/mL)",
        "culture_colony_count": "> 10^5 CFU/mL",
        "culture_organism_1": "Escherichia coli",
        "culture_organism_2": "",
        "status": "Completed",
        "user_name": "Microbiologist",
        "sensitivities": [
            {
                "order_idx": 1,
                "antibiotic_name": "AMIKACIN",
                "sensitivity_pattern_1": "Sensitive",
                "zone_of_inhibition_1": "22",
                "diameter_s": ">= 17",
                "diameter_ms": "15-16",
                "diameter_r": "<= 14",
            },
            {
                "order_idx": 2,
                "antibiotic_name": "CIPROFLOXACIN",
                "sensitivity_pattern_1": "Resistant",
                "zone_of_inhibition_1": "12",
                "diameter_s": ">= 21",
                "diameter_ms": "16-20",
                "diameter_r": "<= 15",
            },
            {
                "order_idx": 3,
                "antibiotic_name": "NITROFURANTOIN",
                "sensitivity_pattern_1": "Sensitive",
                "zone_of_inhibition_1": "20",
                "diameter_s": ">= 17",
                "diameter_ms": "15-16",
                "diameter_r": "<= 14",
            },
        ],
    }

    save_res = client.post(f"/api/results/bill/{bill['id']}", json=payload)
    assert save_res.status_code == 200
    saved = save_res.json()
    assert saved["culture_specimen"] == "Mid-stream Urine"
    assert saved["culture_organism_1"] == "Escherichia coli"
    assert len(saved["sensitivities"]) == 3
    assert saved["sensitivities"][0]["antibiotic_name"] == "AMIKACIN"
    assert saved["sensitivities"][0]["sensitivity_pattern_1"] == "Sensitive"
    assert saved["sensitivities"][1]["antibiotic_name"] == "CIPROFLOXACIN"
    assert saved["sensitivities"][1]["sensitivity_pattern_1"] == "Resistant"

    # 4. Retrieve result and verify persistence
    get_res = client.get(f"/api/results/bill/{bill['id']}")
    assert get_res.status_code == 200
    retrieved = get_res.json()
    assert len(retrieved["sensitivities"]) == 3
    assert retrieved["culture_growth"] == "Pure growth of Escherichia coli (> 10^5 CFU/mL)"
