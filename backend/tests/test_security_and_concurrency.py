"""Unit and integration tests for Security Hardening, Passcode Auth, Concurrency, and Tender Accounting."""

import pytest
from datetime import datetime, timezone
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.main import app
from app.core.config import settings
from app.core.security import create_admin_token, get_current_admin
from app.db.session import get_db
from app.models.bill import Bill, BillItem, BillCounter
from app.models.patient import Patient
from app.models.doctor import Doctor
from app.models.lab_test import LabTest, LabTestParameterLink
from app.models.test_parameter import LabTestParameter
from app.schemas.bill import BillCreate, BillItemCreate
from app.schemas.patient import PatientCreate
from app.services.bill_service import create_new_bill, get_next_bill_number
from app.services.result_service import get_or_create_result_for_bill


def test_auth_verify_admin_passcode(client: TestClient):
    """Test admin passcode verification and bearer token generation."""
    # 1. Invalid passcode returns 401
    bad_res = client.post("/api/auth/verify-admin", json={"passcode": "wrong_secret"})
    assert bad_res.status_code == 401
    assert "Incorrect Administrator passcode" in bad_res.json()["detail"]

    # 2. Correct passcode returns token
    good_res = client.post("/api/auth/verify-admin", json={"passcode": settings.ADMIN_PASSCODE})
    assert good_res.status_code == 200
    data = good_res.json()
    assert data["success"] is True
    assert "token" in data
    token = data["token"]
    assert len(token) > 20

    # 3. Check session status with token
    check_res = client.get("/api/auth/check-admin", headers={"Authorization": f"Bearer {token}"})
    assert check_res.status_code == 200
    assert check_res.json()["is_admin"] is True


def test_unauthenticated_protected_endpoint_rejected():
    """Verify that when dependency override is removed, admin endpoint strictly returns 401."""
    # Temporarily remove dependency override to test raw security layer
    original_override = app.dependency_overrides.pop(get_current_admin, None)
    try:
        with TestClient(app) as raw_client:
            # Attempt to call protected folder verification without auth header
            res = raw_client.post("/api/settings/verify-folder?folder_path=C%3A%5CTest")
            assert res.status_code == 401
            assert "Administrator authentication required" in res.json().get("detail", "")

            # Call with valid Bearer token
            valid_token = create_admin_token()
            auth_res = raw_client.post(
                "/api/settings/verify-folder?folder_path=C%3A%5CTest",
                headers={"Authorization": f"Bearer {valid_token}"},
            )
            # Should not be 401 (either 200 or 400 depending on folder existence)
            assert auth_res.status_code != 401
    finally:
        if original_override:
            app.dependency_overrides[get_current_admin] = original_override


def test_concurrency_safe_bill_counter(db_session: Session):
    """Verify that get_next_bill_number with reserve=True strictly increments sequence."""
    current_year = datetime.now(timezone.utc).year
    
    n1 = get_next_bill_number(db_session, current_year=current_year, reserve=True)
    n2 = get_next_bill_number(db_session, current_year=current_year, reserve=True)
    n3 = get_next_bill_number(db_session, current_year=current_year, reserve=True)

    assert n2 == n1 + 1
    assert n3 == n2 + 1


def test_cash_tender_and_change_accounting(db_session: Session):
    """Verify that when patient tenders ₹500 for a ₹100 bill, paid_amount is capped at ₹100 and change is ₹400."""
    # Ensure patient and doctor exist
    patient = Patient(name="Ramesh Kumar", age_years=45, gender="Male")
    doctor = Doctor(name="Dr. Menon", is_active=True)
    db_session.add_all([patient, doctor])
    db_session.flush()

    # Create test with total 100
    lab_test = LabTest(
        test_code="TEST100",
        test_name="Blood Glucose (Fasting)",
        department_id=1,
        total_amount=100.0,
    )
    db_session.add(lab_test)
    db_session.flush()

    # Bill created with tendered_amount = 500.0
    bill_data = BillCreate(
        patient_id=patient.id,
        doctor_id=doctor.id,
        items=[BillItemCreate(lab_test_id=lab_test.id, rate=100.0)],
        tendered_amount=500.0,
        paid_amount=500.0,  # Even if raw API passed 500 as paid_amount
        payment_mode="Cash",
    )

    created_bill = create_new_bill(db_session, bill_data)

    # Assertions
    assert created_bill.total_amount == 100.0
    assert created_bill.tendered_amount == 500.0
    assert created_bill.paid_amount == 100.0  # Capped at net payable!
    assert created_bill.change_returned == 400.0  # 500 - 100
    assert created_bill.due_amount == 0.0
    assert created_bill.status == "Paid"


def test_parameter_deduplication_pair(db_session: Session):
    """Verify that two billed tests sharing a parameter do not lose observation rows."""
    patient = Patient(name="Anjali Nair", age_years=28, gender="Female")
    doctor = Doctor(name="SELF", is_active=True)
    db_session.add_all([patient, doctor])
    db_session.flush()

    # Shared parameter
    shared_param = LabTestParameter(
        parameter="Colour / Appearance",
        rate=50.0,
        unit="",
        department_id=1,
        ref_range="Straw / Clear",
    )
    db_session.add(shared_param)
    db_session.flush()

    # Test 1 (e.g. Urine Analysis)
    test1 = LabTest(test_code="T_URINE", test_name="Urine Examination", department_id=1, total_amount=100.0)
    db_session.add(test1)
    db_session.flush()
    link1 = LabTestParameterLink(lab_test_id=test1.id, parameter_id=shared_param.id, display_order=1)
    db_session.add(link1)

    # Test 2 (e.g. Sputum or Fluid Analysis reusing Colour)
    test2 = LabTest(test_code="T_FLUID", test_name="Body Fluid Analysis", department_id=1, total_amount=150.0)
    db_session.add(test2)
    db_session.flush()
    link2 = LabTestParameterLink(lab_test_id=test2.id, parameter_id=shared_param.id, display_order=1)
    db_session.add(link2)
    db_session.flush()

    # Create Bill with BOTH tests
    bill = Bill(
        bill_no=get_next_bill_number(db_session, reserve=True),
        patient_id=patient.id,
        doctor_id=doctor.id,
        doctor_name=doctor.name,
        sub_total=250.0,
        total_amount=250.0,
        paid_amount=250.0,
        status="Paid",
    )
    db_session.add(bill)
    db_session.flush()

    item1 = BillItem(bill_id=bill.id, lab_test_id=test1.id, test_code=test1.test_code, test_name=test1.test_name, rate=100.0)
    item2 = BillItem(bill_id=bill.id, lab_test_id=test2.id, test_code=test2.test_code, test_name=test2.test_name, rate=150.0)
    db_session.add_all([item1, item2])
    db_session.commit()

    # Generate results
    result = get_or_create_result_for_bill(db_session, bill.id)

    # Both tests must have their parameter row present!
    test_ids_in_result = [it.lab_test_id for it in result.items]
    assert test1.id in test_ids_in_result
    assert test2.id in test_ids_in_result
    assert len(result.items) == 2
