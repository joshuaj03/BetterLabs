"""Automated tests for BetterLab Reports & Analytics endpoints."""

import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.models.bill import Bill, BillItem
from app.models.patient import Patient
from app.models.doctor import Doctor
from app.models.lab_test import LabTest
from app.models.department import Department
from app.models.test_parameter import LabTestParameter


@pytest.fixture
def setup_report_data(db_session):
    """Seed or query sample data for testing reports."""
    dept = db_session.query(Department).first()
    if not dept:
        dept = Department(name="Biochemistry", description="Clinical Biochemistry")
        db_session.add(dept)
        db_session.commit()
        db_session.refresh(dept)

    test = db_session.query(LabTest).first()
    if not test:
        test = LabTest(
            test_code="TEST_CODE_1",
            test_name="Fasting Blood Sugar Test",
            department_id=dept.id,
            test_class="Routine test",
            total_amount=60.0,
        )
        db_session.add(test)
        db_session.commit()
        db_session.refresh(test)

    doc = db_session.query(Doctor).filter(Doctor.name != "SELF").first()
    if not doc:
        doc = Doctor(name="Dr. Harish Menon", hospital_clinic="City Hospital")
        db_session.add(doc)
        db_session.commit()
        db_session.refresh(doc)

    patient = Patient(
        name="Sunil Kumar Test",
        age_years=45,
        age_months=0,
        age_days=0,
        age_display="45 Years",
        gender="Male",
        phone="9847012345",
    )
    db_session.add(patient)
    db_session.commit()
    db_session.refresh(patient)

    last_bill = db_session.query(Bill).order_by(Bill.id.desc()).first()
    new_bill_no = (last_bill.bill_no + 1) if last_bill else 20269901

    bill = Bill(
        bill_no=new_bill_no,
        patient_id=patient.id,
        doctor_id=doc.id,
        doctor_name=doc.name,
        sub_total=60.0,
        syringe_amount=10.0,
        discount=5.0,
        total_amount=65.0,
        paid_amount=65.0,
        due_amount=0.0,
        payment_mode="Cash",
        status="Paid",
    )
    db_session.add(bill)
    db_session.commit()
    db_session.refresh(bill)



    bill_item = BillItem(
        bill_id=bill.id,
        lab_test_id=test.id,
        test_code=test.test_code,
        test_name=test.test_name,
        test_class=test.test_class,
        rate=60.0,
    )
    db_session.add(bill_item)
    db_session.commit()

    return {
        "dept": dept,
        "test": test,
        "doc": doc,
        "patient": patient,
        "bill": bill,
    }


def test_bill_summary_report(client: TestClient, setup_report_data):
    """Test bill summary report endpoint."""
    res = client.get("/api/reports/bill-summary")
    assert res.status_code == 200
    data = res.json()
    assert "total_bills" in data
    assert data["total_bills"] >= 1
    assert data["total_net"] >= 65.0
    assert len(data["items"]) >= 1
    first_item = data["items"][0]
    assert "bill_no" in first_item
    assert "patient_name" in first_item


def test_bill_details_report(client: TestClient, setup_report_data):
    """Test bill details with itemized tests endpoint."""
    res = client.get("/api/reports/bill-details")
    assert res.status_code == 200
    data = res.json()
    assert data["total_bills"] >= 1
    assert len(data["items"]) >= 1
    first_bill = data["items"][0]
    assert "tests" in first_bill
    assert len(first_bill["tests"]) >= 1


def test_test_wise_report(client: TestClient, setup_report_data):
    """Test test-wise frequency and revenue breakdown."""
    test_code = setup_report_data["test"].test_code
    res = client.get("/api/reports/test-wise")
    assert res.status_code == 200
    data = res.json()
    assert data["total_tests_count"] >= 1
    assert len(data["items"]) >= 1
    item = next((it for it in data["items"] if it["test_code"] == test_code), None)
    assert item is not None
    assert item["count"] >= 1


def test_doctor_wise_report(client: TestClient, setup_report_data):
    """Test doctor referral report endpoint."""
    res = client.get("/api/reports/doctor-wise")
    assert res.status_code == 200
    data = res.json()
    assert data["total_doctors_count"] >= 1
    assert len(data["items"]) >= 1


def test_patient_wise_report(client: TestClient, setup_report_data):
    """Test patient-wise report and history endpoint."""
    # Summary list
    res = client.get("/api/reports/patient-wise")
    assert res.status_code == 200
    data = res.json()
    assert len(data["patients_summary"]) >= 1

    # Single patient history search
    res_search = client.get("/api/reports/patient-wise", params={"search": "Sunil"})
    assert res_search.status_code == 200
    data_search = res_search.json()
    assert data_search["selected_patient"] is not None
    assert "sunil" in data_search["selected_patient"]["name"].lower()
    assert len(data_search["visits"]) >= 1


def test_dashboard_live_stats(client: TestClient, setup_report_data):
    """Test dashboard live stats endpoint."""
    res = client.get("/api/reports/dashboard-stats")
    assert res.status_code == 200
    data = res.json()
    assert "today_billed" in data
    assert "today_collection" in data
    assert "pending_results" in data
    assert "recent_bills" in data


def test_excel_exports(client: TestClient, setup_report_data):
    """Test Excel export binary endpoints."""
    # Bill summary export
    res_bill = client.get("/api/reports/bill-summary/export")
    assert res_bill.status_code == 200
    assert "application/vnd.openxmlformats" in res_bill.headers.get("content-type", "")
    assert len(res_bill.content) > 1000

    # Test wise export
    res_test = client.get("/api/reports/test-wise/export")
    assert res_test.status_code == 200
    assert "application/vnd.openxmlformats" in res_test.headers.get("content-type", "")
    assert len(res_test.content) > 1000

    # Doctor wise export
    res_doc = client.get("/api/reports/doctor-wise/export")
    assert res_doc.status_code == 200
    assert "application/vnd.openxmlformats" in res_doc.headers.get("content-type", "")
    assert len(res_doc.content) > 1000
