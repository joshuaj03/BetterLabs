"""Comprehensive test suite for Billing, Sequential Numbering, Cancellation vs. Deletion,
Result Entry, Print-Locking, and Audit Trail.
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


def get_default_setup_data(client):
    """Fetch active doctor and test for billing tests."""
    docs = client.get("/api/doctors").json()
    self_doc = next(d for d in docs if d["name"].upper() == "SELF")

    tests = client.get("/api/tests").json()
    assert len(tests) > 0
    return self_doc, tests[0]


def test_bill_creation_with_newborn_age(client):
    """Verify creating a bill for a newborn with days/months age notation."""
    doc, test = get_default_setup_data(client)

    payload = {
        "patient": {
            "name": "BABY OF SNEHA",
            "age_years": 0,
            "age_months": 0,
            "age_days": 12,
            "gender": "Female",
            "phone": "9895000001",
        },
        "doctor_id": doc["id"],
        "items": [{"lab_test_id": test["id"], "rate": test["total_amount"]}],
        "discount": 0.0,
        "paid_amount": test["total_amount"],
        "payment_mode": "UPI (GPay/PhonePe)",
        "user_name": "Receptionist",
    }

    response = client.post("/api/bills", json=payload)
    assert response.status_code == 201
    bill = response.json()

    assert bill["bill_no"] > 20000000
    assert bill["patient"]["name"] == "BABY OF SNEHA"
    assert "12 D" in bill["patient"]["age_display"]
    assert bill["status"] == "Paid"
    assert bill["due_amount"] == 0.0
    assert not bill["is_cancelled"]
    assert not bill["is_locked"]


def test_cancellation_vs_deletion_rules(client):
    """Verify that intermediate bills cannot be deleted (must be cancelled),
    while the latest bill of the sequence can be safely deleted.
    """
    doc, test = get_default_setup_data(client)

    # 1. Create Bill A
    res_a = client.post("/api/bills", json={
        "patient": {"name": "PATIENT A", "age_years": 45, "gender": "Male"},
        "doctor_id": doc["id"],
        "items": [{"lab_test_id": test["id"], "rate": 100.0}],
        "paid_amount": 100.0,
        "payment_mode": "Cash",
    })
    bill_a = res_a.json()

    # 2. Create Bill B (subsequent bill)
    res_b = client.post("/api/bills", json={
        "patient": {"name": "PATIENT B", "age_years": 30, "gender": "Female"},
        "doctor_id": doc["id"],
        "items": [{"lab_test_id": test["id"], "rate": 100.0}],
        "paid_amount": 100.0,
        "payment_mode": "Cash",
    })
    bill_b = res_b.json()
    assert bill_b["bill_no"] > bill_a["bill_no"]

    # 3. Attempting to hard-delete intermediate Bill A must FAIL to prevent sequence gap
    del_a_res = client.delete(f"/api/bills/{bill_a['id']}")
    assert del_a_res.status_code == 400
    assert "cannot be hard-deleted" in del_a_res.json()["detail"]
    assert "Cancel Bill" in del_a_res.json()["detail"]

    # 4. Cancelling Bill A must SUCCEED, zeroing financial values while keeping sequence intact
    cancel_res = client.post(f"/api/bills/{bill_a['id']}/cancel", json={
        "reason": "Patient requested cancellation before sample collection",
        "user_name": "Admin",
    })
    assert cancel_res.status_code == 200
    cancelled_bill = cancel_res.json()
    assert cancelled_bill["is_cancelled"] is True
    assert cancelled_bill["status"] == "Cancelled"
    assert cancelled_bill["total_amount"] == 0.0

    # 5. Bill B is the latest bill, so deleting Bill B directly must SUCCEED
    del_b_res = client.delete(f"/api/bills/{bill_b['id']}?user_name=Admin")
    assert del_b_res.status_code == 200
    assert "successfully deleted" in del_b_res.json()["message"]


def test_result_flow_and_lock_rules(client):
    """Verify result entry, abnormal flagging, print locking, and bill-lock enforcement."""
    doc, test = get_default_setup_data(client)

    # 1. Create a fresh bill
    bill_res = client.post("/api/bills", json={
        "patient": {"name": "ROHIT SHARMA", "age_years": 36, "gender": "Male"},
        "doctor_id": doc["id"],
        "items": [{"lab_test_id": test["id"], "rate": test["total_amount"]}],
        "paid_amount": test["total_amount"],
        "payment_mode": "Card",
    })
    bill = bill_res.json()
    bill_id = bill["id"]

    # 2. Get result template for this bill
    tmpl_res = client.get(f"/api/results/bill/{bill_id}")
    assert tmpl_res.status_code == 200
    result_data = tmpl_res.json()
    assert result_data["bill_id"] == bill_id
    assert len(result_data["items"]) > 0

    # 3. Save observations with an abnormal flag
    first_param = result_data["items"][0]
    save_payload = {
        "items": [
            {
                "parameter_id": first_param["parameter_id"],
                "result_value": "185",
                "is_abnormal": True,
                "remarks": "High value detected",
            }
        ],
        "notes": "Patient fasting overnight 12h.",
        "status": "Completed",
        "user_name": "Technician Maya",
    }
    save_res = client.post(f"/api/results/bill/{bill_id}", json=save_payload)
    assert save_res.status_code == 200
    saved_result = save_res.json()
    assert saved_result["status"] == "Completed"
    saved_param = next(p for p in saved_result["items"] if p["parameter_id"] == first_param["parameter_id"])
    assert saved_param["result_value"] == "185"
    assert saved_param["is_abnormal"] is True

    # 4. Bill must now be locked against deletion or cancellation because results exist
    bill_check = client.get(f"/api/bills/{bill_id}").json()
    assert bill_check["is_locked"] is True

    cancel_attempt = client.post(f"/api/bills/{bill_id}/cancel", json={
        "reason": "Test cancel",
        "user_name": "Staff",
    })
    assert cancel_attempt.status_code == 400
    assert "test results have already been generated" in cancel_attempt.json()["detail"]

    # 5. Print the result report -> locks the result
    print_res = client.post(f"/api/results/{saved_result['id']}/print?user_name=Dr.Pathologist")
    assert print_res.status_code == 200
    printed_result = print_res.json()
    assert printed_result["status"] == "Printed"
    assert printed_result["is_locked"] is True

    # 6. Attempting to edit a locked result without force_override must fail
    edit_attempt = client.post(f"/api/results/bill/{bill_id}", json={
        "items": [{"parameter_id": first_param["parameter_id"], "result_value": "180", "is_abnormal": True}],
        "force_override": False,
        "user_name": "Staff",
    })
    assert edit_attempt.status_code == 400
    assert "locked against modifications" in edit_attempt.json()["detail"]

    # 7. Editing with force_override=True succeeds with audit trail
    override_edit = client.post(f"/api/results/bill/{bill_id}", json={
        "items": [{"parameter_id": first_param["parameter_id"], "result_value": "182", "is_abnormal": True}],
        "force_override": True,
        "user_name": "Staff With Warning",
    })
    assert override_edit.status_code == 200
    override_param = next(p for p in override_edit.json()["items"] if p["parameter_id"] == first_param["parameter_id"])
    assert override_param["result_value"] == "182"

    # 8. Deleting the result report unlocks the parent bill
    del_result = client.delete(f"/api/results/{saved_result['id']}?user_name=Admin")
    assert del_result.status_code == 200

    unlocked_bill = client.get(f"/api/bills/{bill_id}").json()
    assert unlocked_bill["is_locked"] is False


def test_activity_monitor_audit_logs(client):
    """Verify that operations are accurately tracked in the Activity Monitor."""
    audit_res = client.get("/api/audit?limit=10")
    assert audit_res.status_code == 200
    logs = audit_res.json()
    assert len(logs) > 0
    actions = [log["action"] for log in logs]
    assert any(a in ["CREATE", "CANCEL", "SAVE", "PRINT"] for a in actions)


def test_syringe_and_past_date_rules(client):
    """Verify syringe amount addition to net payable and past date vs future date validation."""
    from datetime import datetime, timezone, timedelta
    doc, test = get_default_setup_data(client)

    # 1. Past date bill with syringe amount
    past_date = (datetime.now(timezone.utc) - timedelta(days=2)).isoformat()
    res = client.post("/api/bills", json={
        "patient": {"name": "PRIYA NAIR", "age_years": 29, "gender": "Female", "phone": "9847112233"},
        "doctor_id": doc["id"],
        "items": [{"lab_test_id": test["id"], "rate": 200.0}],
        "syringe_amount": 30.0,
        "discount": 10.0,
        "paid_amount": 220.0,
        "payment_mode": "UPI",
        "bill_date": past_date,
    })
    assert res.status_code == 201
    bill = res.json()
    # (200 + 30) - 10 = 220
    assert bill["sub_total"] == 200.0
    assert bill["syringe_amount"] == 30.0
    assert bill["discount"] == 10.0
    assert bill["total_amount"] == 220.0
    assert bill["paid_amount"] == 220.0
    assert bill["due_amount"] == 0.0
    assert bill["status"] == "Paid"

    # 2. Future date bill must be rejected
    future_date = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    future_res = client.post("/api/bills", json={
        "patient": {"name": "INVALID FUTURE", "age_years": 30, "gender": "Male"},
        "doctor_id": doc["id"],
        "items": [{"lab_test_id": test["id"], "rate": 100.0}],
        "bill_date": future_date,
    })
    assert future_res.status_code == 400
    assert "cannot be in the future" in future_res.json()["detail"]


def test_patient_typeahead_search(client):
    """Verify searching patients by name or phone for autocomplete."""
    # Search for PRIYA created above
    res = client.get("/api/patients?search=PRIYA")
    assert res.status_code == 200
    pts = res.json()
    assert len(pts) >= 1
    assert any("PRIYA" in p["name"] for p in pts)

    # Search by phone
    res_phone = client.get("/api/patients?search=9847112233")
    assert res_phone.status_code == 200
    assert any(p["phone"] == "9847112233" for p in res_phone.json())


def test_result_registry_pending_bills_and_custom_ranges(client):
    """Verify pending bills queue, result registry list, technician assignment,
    and instance-level unit/reference range overrides without altering master parameters.
    """
    doc, test = get_default_setup_data(client)

    # 1. Create a bill for pending queue test
    bill_res = client.post("/api/bills", json={
        "patient": {"name": "DEVAKI AMMA", "age_years": 62, "gender": "Female", "phone": "9447112244"},
        "doctor_id": doc["id"],
        "items": [{"lab_test_id": test["id"], "rate": test["total_amount"]}],
        "paid_amount": test["total_amount"],
        "payment_mode": "Cash",
    })
    assert bill_res.status_code == 201
    bill = bill_res.json()
    bill_id = bill["id"]

    # 2. Check pending bills queue contains this bill
    pending_res = client.get("/api/results/pending-bills")
    assert pending_res.status_code == 200
    pending_bills = pending_res.json()
    assert any(b["id"] == bill_id for b in pending_bills)

    # 3. Retrieve template and get original parameter unit and ref_range
    tmpl = client.get(f"/api/results/bill/{bill_id}").json()
    orig_item = tmpl["items"][0]
    param_id = orig_item["parameter_id"]
    orig_unit = orig_item["unit"]
    orig_ref = orig_item["ref_range"]

    # 4. Save result with instance-level custom unit, custom ref_range, and technician name
    custom_unit = "mg/dL (Custom)"
    custom_ref = "70 - 110 (Fasting Adult)"
    save_res = client.post(f"/api/results/bill/{bill_id}", json={
        "items": [
            {
                "parameter_id": param_id,
                "result_value": "104",
                "unit": custom_unit,
                "ref_range": custom_ref,
                "is_abnormal": False,
            }
        ],
        "technician_name": "Sunitha",
        "notes": "Sample collected under fasting state.",
        "status": "Completed",
        "user_name": "Technician",
    })
    assert save_res.status_code == 200
    saved = save_res.json()
    assert saved["technician_name"] == "Sunitha"
    assert saved["status"] == "Completed"
    saved_item = next(it for it in saved["items"] if it["parameter_id"] == param_id)
    assert saved_item["unit"] == custom_unit
    assert saved_item["ref_range"] == custom_ref
    assert saved_item["department_name"] is not None

    # 5. Verify the master parameter was NOT modified in the database
    params_res = client.get("/api/parameters").json()
    master_param = next(p for p in params_res if p["id"] == param_id)
    assert master_param["unit"] == orig_unit
    assert master_param["ref_range"] == orig_ref

    # 6. Verify Result Registry listing
    reg_res = client.get(f"/api/results?search={bill['bill_no']}")
    assert reg_res.status_code == 200
    registry_list = reg_res.json()
    assert len(registry_list) >= 1
    assert any(r["bill_no"] == bill["bill_no"] for r in registry_list)


def test_department_scoped_save_print_and_locking(client):
    """Verify that printing results for one department locks ONLY that department,
    keeps the bill in the pending bills queue, and allows editing the remaining departments.
    """
    doc, test = get_default_setup_data(client)

    # 1. Fetch tests across two departments (e.g. Hematology and Biochemistry)
    all_tests = client.get("/api/tests").json()
    hem_test = next((t for t in all_tests if "hema" in (t["department_name"] or "").lower()), None)
    bio_test = next((t for t in all_tests if "bio" in (t["department_name"] or "").lower()), None)
    if not hem_test or not bio_test or hem_test["department_name"] == bio_test["department_name"]:
        for t1 in all_tests:
            for t2 in all_tests:
                if t1.get("department_name") and t2.get("department_name") and t1["department_name"] != t2["department_name"]:
                    hem_test, bio_test = t1, t2
                    break
            if hem_test and bio_test and hem_test.get("department_name") != bio_test.get("department_name"):
                break

    if not hem_test or not bio_test or hem_test.get("department_name") == bio_test.get("department_name"):
        depts = client.get("/api/departments").json()
        dept1 = next((d for d in depts if "hema" in d["name"].lower()), depts[0])
        dept2 = next((d for d in depts if d["id"] != dept1["id"]), depts[1] if len(depts) > 1 else depts[0])
        
        p1 = client.post("/api/parameters", json={
            "parameter": f"DeptParam1_{uuid.uuid4().hex[:6]}",
            "rate": 50.0, "unit": "g/dl", "department_id": dept1["id"], "ref_range": "10-20"
        }).json()
        hem_test = client.post("/api/tests", json={
            "test_code": f"HD_{uuid.uuid4().hex[:4]}",
            "test_name": f"Hematology Test {uuid.uuid4().hex[:4]}",
            "department_id": dept1["id"], "test_class": "Routine test",
            "hide_test_name_in_result": False, "total_amount": 50.0,
            "parameter_ids": [p1["id"]]
        }).json()
        
        p2 = client.post("/api/parameters", json={
            "parameter": f"DeptParam2_{uuid.uuid4().hex[:6]}",
            "rate": 75.0, "unit": "mg/dl", "department_id": dept2["id"], "ref_range": "50-100"
        }).json()
        bio_test = client.post("/api/tests", json={
            "test_code": f"BD_{uuid.uuid4().hex[:4]}",
            "test_name": f"Biochemistry Test {uuid.uuid4().hex[:4]}",
            "department_id": dept2["id"], "test_class": "Routine test",
            "hide_test_name_in_result": False, "total_amount": 75.0,
            "parameter_ids": [p2["id"]]
        }).json()


    # 2. Create bill with both tests
    bill_res = client.post("/api/bills", json={
        "patient": {"name": "RADHIKA MENON", "age_years": 45, "gender": "Female", "phone": "9847998877"},
        "doctor_id": doc["id"],
        "items": [
            {"lab_test_id": hem_test["id"], "rate": hem_test["total_amount"]},
            {"lab_test_id": bio_test["id"], "rate": bio_test["total_amount"]},
        ],
        "paid_amount": hem_test["total_amount"] + bio_test["total_amount"],
        "payment_mode": "Cash",
    })
    assert bill_res.status_code == 201
    bill = bill_res.json()
    bill_id = bill["id"]

    # 3. Retrieve template
    tmpl = client.get(f"/api/results/bill/{bill_id}").json()
    assert len(tmpl["items"]) >= 2
    hem_dept_name = next(it["department_name"] for it in tmpl["items"] if it["lab_test_id"] == hem_test["id"])
    bio_dept_name = next(it["department_name"] for it in tmpl["items"] if it["lab_test_id"] == bio_test["id"])

    hem_items = [it for it in tmpl["items"] if it["department_name"] == hem_dept_name]
    bio_items = [it for it in tmpl["items"] if it["department_name"] == bio_dept_name]

    # 4. Save results for Hematology items only
    client.post(f"/api/results/bill/{bill_id}", json={
        "items": [
            {"parameter_id": it["parameter_id"], "result_value": "12.5", "is_abnormal": False}
            for it in hem_items
        ],
        "status": "Draft",
        "user_name": "Tech Sunitha",
    })

    # 5. Print Hematology department alone
    print_hem = client.post(f"/api/results/{tmpl['id']}/print?user_name=Tech+Sunitha&department={hem_dept_name}").json()
    assert print_hem["is_locked"] is False  # Entire bill is NOT locked!
    assert hem_dept_name in print_hem["printed_departments"]
    assert print_hem["status"] == "Partial"

    # All Hematology items must be locked
    for it in print_hem["items"]:
        if it["department_name"] == hem_dept_name:
            assert it["is_locked"] is True
        elif it["department_name"] == bio_dept_name:
            assert it["is_locked"] is False  # Biochemistry items remain unlocked!

    # 6. Bill MUST still appear in pending bills queue because Biochemistry is still pending!
    pending = client.get("/api/results/pending-bills").json()
    assert any(b["id"] == bill_id for b in pending)

    # 7. Attempting to modify locked Hematology items without force_override must fail
    fail_edit = client.post(f"/api/results/bill/{bill_id}", json={
        "items": [{"parameter_id": hem_items[0]["parameter_id"], "result_value": "99.9", "is_abnormal": False}],
        "force_override": False,
        "user_name": "Tech",
    })
    assert fail_edit.status_code == 400
    assert "locked/printed department" in fail_edit.json()["detail"]

    # 8. Modifying Biochemistry items (unlocked department) MUST succeed without force_override
    save_bio = client.post(f"/api/results/bill/{bill_id}", json={
        "items": [
            {"parameter_id": it["parameter_id"], "result_value": "95", "is_abnormal": False}
            for it in bio_items
        ],
        "status": "Draft",
        "user_name": "Tech",
    })
    assert save_bio.status_code == 200

    # 9. Now print Biochemistry department
    print_bio = client.post(f"/api/results/{tmpl['id']}/print?user_name=Tech+Sunitha&department={bio_dept_name}").json()
    # Now all departments are printed -> entire bill is locked and status is Printed
    assert print_bio["is_locked"] is True
    assert print_bio["status"] == "Printed"

    # 10. Bill drops out of pending bills queue
    pending_after = client.get("/api/results/pending-bills").json()
    assert not any(b["id"] == bill_id for b in pending_after)



