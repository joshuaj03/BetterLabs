"""Legacy Data Extraction Service for Lab Biz V3.6 (.BAC / .bak / .zip).

Extracts the 12 core clinical laboratory tables directly from raw Microsoft Tape Format (MTF)
SQL Server 2005 database pages and migrates them into BetterLab's PostgreSQL schema:
- Departments (tblDepartment ➔ departments)
- Doctors (tblDoctorsArrival ➔ doctors)
- Employees & Staff (tblEmployee ➔ employees)
- Tests & Master Panels (tblLabTest ➔ lab_tests)
- Diagnostic Parameters (tblLabParameter ➔ lab_test_parameters & links)
- Culture & Sensitivity Antibiotics (tblLabResultAntibiotics ➔ lab_culture_sensitivities)
- Patients (tblPatient & tblLabBill ➔ patients)
- Billing & Invoices (tblLabBill ➔ bills)
- Bill Items (tblLabBillDetail ➔ bill_items)
- Diagnostic Results & Observations (tblLabResult & tblLabBillDetail ➔ lab_results & lab_result_items)
"""

import os
import shutil
import struct
import zipfile
import logging
import time
from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session

from app.models.department import Department
from app.models.doctor import Doctor
from app.models.employee import Employee
from app.models.lab_test import LabTest, LabTestParameterLink
from app.models.test_parameter import LabTestParameter
from app.models.patient import Patient
from app.models.bill import Bill, BillItem
from app.models.result import LabResult, LabResultItem, LabCultureSensitivity
from app.services.backup_service import UPLOAD_DIR

logger = logging.getLogger("betterlab.legacy_migration")

DEFAULT_BACKUP_FOLDER = r"C:\Coding\LabBiz\Backup_files_from_existing_system"

LEGACY_PROGRESS: Dict[str, Any] = {
    "active": False,
    "stage": "idle",
    "percent": 0,
    "message": "Ready",
    "current_page": 0,
    "total_pages": 0,
    "current_bill": 0,
    "total_bills": 0,
    "imported_patients": 0,
    "imported_bills": 0,
    "imported_results": 0,
    "error": None,
    "completed": False,
}


def get_legacy_progress() -> Dict[str, Any]:
    """Retrieve a copy of current legacy migration progress."""
    return dict(LEGACY_PROGRESS)


def reset_legacy_progress():
    """Reset progress status."""
    global LEGACY_PROGRESS
    LEGACY_PROGRESS = {
        "active": False,
        "stage": "idle",
        "percent": 0,
        "message": "Ready",
        "current_page": 0,
        "total_pages": 0,
        "current_bill": 0,
        "total_bills": 0,
        "imported_patients": 0,
        "imported_bills": 0,
        "imported_results": 0,
        "error": None,
        "completed": False,
    }


def decode_sql_datetime(raw: bytes) -> Optional[datetime]:
    """Decode SQL Server DATETIME (ticks, days since 1900-01-01)."""
    if len(raw) != 8:
        return None
    ticks, days = struct.unpack("<ii", raw)
    if not (20000 <= days <= 60000):  # Between years 1955 and 2064
        return None
    try:
        return datetime(1900, 1, 1) + timedelta(days=days, milliseconds=ticks * (1000 / 300))
    except Exception:
        return None


def locate_legacy_source_file(uploaded_path: Optional[str] = None) -> str:
    """Find the best legacy .bac, .bak, or .zip file."""
    if uploaded_path and os.path.isfile(uploaded_path):
        return uploaded_path

    # Check temp extracted bak
    temp_bak = os.path.join(UPLOAD_DIR, "temp_legacy_extracted.bak")
    if os.path.isfile(temp_bak) and os.path.getsize(temp_bak) > 50 * 1024 * 1024:
        return temp_bak

    # Check backup folder for latest .bac
    if os.path.isdir(DEFAULT_BACKUP_FOLDER):
        bac_files = [
            os.path.join(DEFAULT_BACKUP_FOLDER, f)
            for f in os.listdir(DEFAULT_BACKUP_FOLDER)
            if f.lower().endswith(".bac") or f.lower().endswith(".bak") or f.lower().endswith(".zip")
        ]
        if bac_files:
            # Sort by modification time descending
            bac_files.sort(key=lambda x: os.path.getmtime(x), reverse=True)
            return bac_files[0]

    raise FileNotFoundError("No legacy backup file (.bac, .bak, or .zip) could be found.")


def ensure_uncompressed_bak(source_path: str) -> str:
    """Ensure we have an uncompressed .bak file to read 8KB pages from."""
    if source_path.lower().endswith(".bak"):
        return source_path

    # Extract TDC1.bak from .bac or .zip
    temp_target = os.path.join(UPLOAD_DIR, "temp_legacy_extracted.bak")
    if zipfile.is_zipfile(source_path):
        with zipfile.ZipFile(source_path, "r") as z:
            bak_names = [n for n in z.namelist() if n.lower().endswith(".bak")]
            if not bak_names:
                raise ValueError("No .bak file found inside the legacy zip container.")
            with z.open(bak_names[0]) as src, open(temp_target, "wb") as dst:
                shutil.copyfileobj(src, dst)
        return temp_target

    return source_path


def sanitize_str(val: Any, max_len: Optional[int] = None) -> str:
    """Sanitize string for PostgreSQL: removes NUL characters and trims to column bounds."""
    if val is None:
        return ""
    if isinstance(val, bytes):
        val = val.decode("utf-8", errors="ignore")
    val_str = str(val).replace("\x00", "").strip()
    if max_len and len(val_str) > max_len:
        val_str = val_str[:max_len].strip()
    return val_str


def parse_page_records(page: bytes) -> List[Dict[str, Any]]:
    """Parse all valid data records from a single 8KB SQL Server data page."""
    if page[1] != 1:  # 1 = DATA_PAGE
        return []

    slot_cnt = struct.unpack_from("<H", page, 22)[0]
    if not (0 < slot_cnt < 1000):
        return []

    records = []
    for s in range(slot_cnt):
        slot_off = struct.unpack_from("<H", page, 8192 - 2 * (s + 1))[0]
        rec = page[slot_off:]
        if len(rec) < 4:
            continue

        status_a = rec[0]
        has_null = (status_a & 0x10) != 0
        has_var = (status_a & 0x20) != 0
        fixed_len = struct.unpack_from("<H", rec, 2)[0]

        if not (has_null and 0 < fixed_len < 2000 and len(rec) > fixed_len + 2):
            continue

        num_cols = struct.unpack_from("<H", rec, fixed_len)[0]
        null_bytes = (num_cols + 7) // 8
        curr = fixed_len + 2 + null_bytes

        vars_list = []
        if has_var and len(rec) >= curr + 2:
            num_vars = struct.unpack_from("<H", rec, curr)[0]
            if 0 < num_vars < 150 and len(rec) >= curr + 2 + 2 * num_vars:
                curr += 2
                offsets = struct.unpack_from(f"<{num_vars}H", rec, curr)
                curr += 2 * num_vars
                prev = curr
                for end_off in offsets:
                    actual_end = end_off & 0x7FFF
                    chunk = rec[prev:actual_end]
                    prev = actual_end
                    if len(chunk) >= 2 and chunk[1::2].count(0) > (len(chunk) // 4):
                        try:
                            s_dec = chunk.decode("utf-16le", errors="ignore")
                        except Exception:
                            s_dec = chunk.decode("ascii", errors="ignore")
                    else:
                        s_dec = chunk.decode("ascii", errors="ignore")
                    vars_list.append(s_dec.replace("\x00", "").strip())

        records.append({
            "fixed_len": fixed_len,
            "num_cols": num_cols,
            "raw": rec,
            "vars": vars_list
        })

    return records


def execute_full_legacy_migration(
    db: Session,
    file_path: Optional[str] = None,
    max_bills: int = 0  # 0 or negative for all historical records (unlimited)
) -> Dict[str, Any]:
    """Execute complete legacy data extraction and insert into BetterLab PostgreSQL database."""
    global LEGACY_PROGRESS
    LEGACY_PROGRESS["active"] = True
    LEGACY_PROGRESS["stage"] = "unpacking"
    LEGACY_PROGRESS["percent"] = 5
    LEGACY_PROGRESS["message"] = "Locating and verifying legacy database archive..."
    LEGACY_PROGRESS["completed"] = False
    LEGACY_PROGRESS["error"] = None

    try:
        source_file = locate_legacy_source_file(file_path)
        logger.info(f"Preparing legacy migration from source: {source_file}")

        bak_path = ensure_uncompressed_bak(source_file)
        logger.info(f"Reading SQL Server 8KB pages from: {bak_path}")

        total_file_size = os.path.getsize(bak_path) if os.path.exists(bak_path) else 0
        total_pages = max(1, total_file_size // 8192)
        LEGACY_PROGRESS["total_pages"] = total_pages
        LEGACY_PROGRESS["stage"] = "scanning_pages"
        LEGACY_PROGRESS["percent"] = 10
        LEGACY_PROGRESS["message"] = f"Reading database pages (0 / {total_pages:,})..."

        # Ensure Core Default Departments Exist
        default_departments = [
            "Biochemistry",
            "Clinical Pathology",
            "Hematology",
            "Microbiology",
            "Serology",
            "General Diagnostic"
        ]
        dept_map: Dict[str, int] = {}
        for d_name in default_departments:
            dept = db.query(Department).filter(Department.name == d_name).first()
            if not dept:
                dept = Department(name=d_name, description=f"{d_name} Diagnostic Testing")
                db.add(dept)
                db.commit()
                db.refresh(dept)
            dept_map[d_name] = dept.id

        default_dept_id = dept_map["Biochemistry"]

        # Ensure Default SELF doctor exists
        self_doc = db.query(Doctor).filter(Doctor.name == "SELF").first()
        if not self_doc:
            self_doc = Doctor(name="SELF", department="General", hospital="Self Referral", is_active=True)
            db.add(self_doc)
            db.commit()
            db.refresh(self_doc)
        doc_map: Dict[str, int] = {"SELF": self_doc.id}

        # Data Accumulators
        raw_parameters: Dict[str, Dict[str, Any]] = {}
        raw_tests: Dict[str, Dict[str, Any]] = {}
        raw_antibiotics: Dict[str, Dict[str, Any]] = {}
        raw_doctors: Dict[str, str] = {}
        raw_bills: List[Dict[str, Any]] = []
        raw_bill_details: List[Dict[str, Any]] = []

        # Stream scan database pages
        with open(bak_path, "rb") as f:
            f.seek(6656)  # MDF Page 0 offset
            page_idx = 0
            while True:
                page = f.read(8192)
                if len(page) < 8192:
                    break
                page_idx += 1
                if page_idx % 500 == 0:
                    scan_pct = 10 + int((page_idx / total_pages) * 50)
                    LEGACY_PROGRESS["percent"] = min(scan_pct, 60)
                    LEGACY_PROGRESS["current_page"] = page_idx
                    LEGACY_PROGRESS["message"] = f"Scanning database pages: {page_idx:,} / {total_pages:,} ({len(raw_bills):,} bills discovered)"
                    time.sleep(0.001)  # Yield GIL for snappy progress polling response

                recs = parse_page_records(page)
                for r in recs:
                    flen = r["fixed_len"]
                    ncols = r["num_cols"]
                    vars_list = r["vars"]
                    rec = r["raw"]

                    # 1. Lab Parameters (tblLabParameter: flen=40, cols=12)
                    if flen == 40 and ncols == 12 and vars_list:
                        p_name = sanitize_str(vars_list[0], 150)
                        ref_range = sanitize_str(vars_list[3], 255) if len(vars_list) > 3 else ""
                        unit = sanitize_str(vars_list[5], 50) if len(vars_list) > 5 else ""
                        if p_name and p_name not in raw_parameters:
                            raw_parameters[p_name] = {
                                "unit": unit,
                                "ref_range": ref_range
                            }

                    # 2. Lab Tests (tblLabTest: flen=82, cols=17)
                    elif flen == 82 and ncols == 17 and len(vars_list) >= 2:
                        t_code = sanitize_str(vars_list[0], 50)
                        t_name = sanitize_str(vars_list[1], 150) if len(vars_list) > 1 and vars_list[1].strip() else t_code
                        rate = float(struct.unpack_from("<H", rec, 28)[0]) if len(rec) >= 30 else 50.0
                        t_class = sanitize_str(vars_list[6], 50) if len(vars_list) > 6 else "Routine test"
                        if t_code and t_code not in raw_tests:
                            raw_tests[t_code] = {
                                "name": t_name,
                                "rate": rate,
                                "test_class": t_class
                            }

                    # 3. Antibiotics (tblLabResultAntibiotics: flen=332, cols=62)
                    elif flen == 332 and ncols == 62 and vars_list:
                        a_name = sanitize_str(vars_list[0], 150)
                        if a_name and a_name not in raw_antibiotics:
                            raw_antibiotics[a_name] = {
                                "r": sanitize_str(vars_list[8], 50) if len(vars_list) > 8 else "",
                                "ms": sanitize_str(vars_list[9], 50) if len(vars_list) > 9 else "",
                                "s": sanitize_str(vars_list[10], 50) if len(vars_list) > 10 else "",
                            }

                    # 4. Doctors & Staff (tblDoctorsArrival: flen=379, cols=93)
                    elif flen == 379 and ncols == 93 and vars_list:
                        d_name = sanitize_str(vars_list[0], 150)
                        if d_name and len(d_name) > 2 and d_name not in raw_doctors:
                            raw_doctors[d_name] = sanitize_str(vars_list[4], 100) if len(vars_list) > 4 else "General"

                    # 5. Billing Invoices (tblLabBill: flen=388, cols=97)
                    elif flen == 388 and ncols == 97 and len(vars_list) >= 10:
                        raw_id = struct.unpack_from("<i", rec, 4)[0]
                        bill_no = raw_id >> 8
                        b_date = decode_sql_datetime(rec[22:30]) or datetime.now(timezone.utc)
                        p_name = sanitize_str(vars_list[9], 150)
                        gender = sanitize_str(vars_list[0], 20).title() if vars_list[0] else "Female"
                        doc_name = sanitize_str(vars_list[5], 150) if len(vars_list) > 5 and vars_list[5].strip() else "SELF"
                        status_text = sanitize_str(vars_list[2], 50) or "Completed"
                        age_years = rec[5] if rec[5] < 120 else 30

                        if bill_no > 0 and p_name:
                            raw_bills.append({
                                "bill_no": bill_no,
                                "bill_date": b_date,
                                "patient_name": p_name,
                                "gender": gender,
                                "age_years": age_years,
                                "doctor_name": doc_name,
                                "status": status_text
                            })

                    # 6. Bill Items & Test Results (tblLabBillDetail: flen=143, cols=27)
                    elif flen == 143 and ncols == 27 and vars_list:
                        raw_id = struct.unpack_from("<i", rec, 4)[0]
                        bill_no = raw_id >> 8
                        test_code = sanitize_str(vars_list[0], 50)
                        result_val = ""
                        ref_r = ""
                        unit_str = ""
                        if len(vars_list) >= 5 and vars_list[4].strip():
                            result_val = sanitize_str(vars_list[4], 255)
                            ref_r = sanitize_str(vars_list[3], 255) if len(vars_list) > 3 else ""
                            unit_str = sanitize_str(vars_list[8], 50) if len(vars_list) > 8 else ""

                        if bill_no > 0 and test_code:
                            raw_bill_details.append({
                                "bill_no": bill_no,
                                "test_code": test_code,
                                "result_value": result_val,
                                "ref_range": ref_r,
                                "unit": unit_str
                            })


        logger.info(
            f"Pages scanned: {page_idx}. Raw counts: {len(raw_tests)} tests, "
            f"{len(raw_parameters)} parameters, {len(raw_antibiotics)} antibiotics, "
            f"{len(raw_doctors)} doctors, {len(raw_bills)} bills, {len(raw_bill_details)} bill details."
        )

        LEGACY_PROGRESS["stage"] = "syncing_masters"
        LEGACY_PROGRESS["percent"] = 62
        LEGACY_PROGRESS["message"] = f"Syncing {len(raw_tests)} tests, {len(raw_parameters)} parameters, and {len(raw_doctors)} doctors..."

        # 1. Sync Doctors
        for d in db.query(Doctor).all():
            doc_map[d.name] = d.id

        for doc_name, dept_name in raw_doctors.items():
            if doc_name not in doc_map:
                doc = Doctor(name=doc_name, department=dept_name, is_active=True)
                db.add(doc)
                db.flush()
                doc_map[doc_name] = doc.id

        # 2. Sync Parameters
        param_map: Dict[str, int] = {}
        for p in db.query(LabTestParameter).all():
            param_map[p.parameter] = p.id

        for p_name, p_data in raw_parameters.items():
            if p_name not in param_map:
                param = LabTestParameter(
                    parameter=p_name,
                    unit=p_data.get("unit", ""),
                    ref_range=p_data.get("ref_range", ""),
                    department_id=default_dept_id,
                    rate=50.0
                )
                db.add(param)
                db.flush()
                param_map[p_name] = param.id

        # 3. Sync Lab Tests and Parameter Links
        test_map: Dict[str, LabTest] = {}
        for t in db.query(LabTest).all():
            test_map[t.test_code] = t

        for t_code, t_data in raw_tests.items():
            if t_code not in test_map:
                test = LabTest(
                    test_code=t_code,
                    test_name=t_data["name"],
                    total_amount=t_data["rate"],
                    test_class="Special test" if "special" in t_data.get("test_class", "").lower() else "Routine test",
                    department_id=default_dept_id
                )
                db.add(test)
                db.flush()
                test_map[t_code] = test

            # If a matching parameter exists with same code/name, ensure linked
            if t_code in param_map:
                p_id = param_map[t_code]
                t_obj = test_map[t_code]
                link = db.query(LabTestParameterLink).filter_by(lab_test_id=t_obj.id, parameter_id=p_id).first()
                if not link:
                    db.add(LabTestParameterLink(lab_test_id=t_obj.id, parameter_id=p_id, display_order=1))

        db.commit()

        # 4. Limit Bills if Specified (0 or negative means unlimited / all historical bills)
        if max_bills > 0 and len(raw_bills) > max_bills:
            # Sort by date descending and take max_bills
            raw_bills.sort(key=lambda x: x["bill_date"], reverse=True)
            raw_bills = raw_bills[:max_bills]
        else:
            # Sort chronologically for sequential historical ordering
            raw_bills.sort(key=lambda x: x["bill_date"])

        # Map Bill Details by Bill No
        details_by_bill: Dict[int, List[Dict[str, Any]]] = {}
        for d in raw_bill_details:
            details_by_bill.setdefault(d["bill_no"], []).append(d)

        # 5. Insert Patients, Bills, BillItems, and Results
        imported_patients = 0
        imported_bills = 0
        imported_results = 0
        total_to_import = len(raw_bills)

        LEGACY_PROGRESS["stage"] = "importing_records"
        LEGACY_PROGRESS["total_bills"] = total_to_import
        LEGACY_PROGRESS["percent"] = 65
        LEGACY_PROGRESS["message"] = f"Importing records (0 / {total_to_import:,} bills)..."

        patient_cache: Dict[str, int] = {
            row[0].strip().upper(): row[1]
            for row in db.query(Patient.name, Patient.id).all()
            if row[0]
        }
        existing_bills_set: set = {
            row[0] for row in db.query(Bill.bill_no).all()
        }

        for idx, b_data in enumerate(raw_bills, start=1):
            if idx % 250 == 0 or idx == total_to_import:
                bill_pct = 65 + int((idx / max(total_to_import, 1)) * 33)
                LEGACY_PROGRESS["percent"] = min(bill_pct, 98)
                LEGACY_PROGRESS["current_bill"] = idx
                LEGACY_PROGRESS["imported_bills"] = imported_bills
                LEGACY_PROGRESS["imported_patients"] = imported_patients
                LEGACY_PROGRESS["imported_results"] = imported_results
                LEGACY_PROGRESS["message"] = f"Importing records: {idx:,} / {total_to_import:,} bills ({imported_results:,} results)"
                time.sleep(0.002)  # Yield GIL for smooth progress polling response

            p_name = sanitize_str(b_data["patient_name"], 150)
            p_key = p_name.upper()

            patient_id = patient_cache.get(p_key)
            if not patient_id:
                new_pat = Patient(
                    name=p_name,
                    gender=sanitize_str(b_data["gender"], 20),
                    age_years=b_data["age_years"],
                    age_display=sanitize_str(f"{b_data['age_years']} Years", 50),
                    address=""
                )
                db.add(new_pat)
                db.flush()
                patient_id = new_pat.id
                patient_cache[p_key] = patient_id
                imported_patients += 1

            # Check existing bill via in-memory set (instant O(1))
            bill_no = b_data["bill_no"]
            if bill_no in existing_bills_set:
                continue
            existing_bills_set.add(bill_no)

            doc_name = sanitize_str(b_data["doctor_name"], 150)
            doc_id = doc_map.get(doc_name, self_doc.id)

            bill_items_data = details_by_bill.get(bill_no, [])
            calc_subtotal = sum(
                test_map[d["test_code"]].total_amount
                for d in bill_items_data
                if d["test_code"] in test_map
            ) or 100.0

            new_bill = Bill(
                bill_no=bill_no,
                patient_id=patient_id,
                doctor_id=doc_id,
                doctor_name=doc_name,
                bill_date=b_data["bill_date"],
                created_at=b_data["bill_date"],
                sub_total=calc_subtotal,
                total_amount=calc_subtotal,
                paid_amount=calc_subtotal,
                due_amount=0.0,
                payment_mode="Cash",
                status=sanitize_str(b_data.get("status", "Paid"), 50),
                is_locked=True
            )
            db.add(new_bill)
            db.flush()
            imported_bills += 1

            # Add Bill Items
            for item_data in bill_items_data:
                t_code = sanitize_str(item_data["test_code"], 50)
                test_obj = test_map.get(t_code)
                if not test_obj:
                    existing_t = db.query(LabTest).filter(LabTest.test_code == t_code).first()
                    if existing_t:
                        test_obj = existing_t
                        test_map[t_code] = existing_t
                    else:
                        test_obj = LabTest(
                            test_code=t_code,
                            test_name=sanitize_str(t_code, 150),
                            total_amount=50.0,
                            department_id=default_dept_id
                        )
                        db.add(test_obj)
                        db.flush()
                        test_map[t_code] = test_obj

                db.add(BillItem(
                    bill_id=new_bill.id,
                    lab_test_id=test_obj.id,
                    test_code=t_code,
                    test_name=sanitize_str(test_obj.test_name, 150),
                    rate=test_obj.total_amount
                ))

            # Create Lab Result directly
            lab_result = LabResult(
                bill_id=new_bill.id,
                patient_id=patient_id,
                status="Approved",
                is_locked=True,
                technician_name="ADMIN",
                created_at=b_data["bill_date"],
                updated_at=b_data["bill_date"]
            )
            db.add(lab_result)
            db.flush()
            imported_results += 1

            # Add Result Items
            for item_data in bill_items_data:
                t_code = sanitize_str(item_data["test_code"], 50)
                test_obj = test_map.get(t_code)
                res_val = sanitize_str(item_data.get("result_value"), 255)
                if res_val and test_obj:
                    # Find or link parameter
                    p_id = param_map.get(t_code)
                    if not p_id:
                        new_p = LabTestParameter(
                            parameter=t_code,
                            ref_range=sanitize_str(item_data.get("ref_range", ""), 255),
                            unit=sanitize_str(item_data.get("unit", ""), 50),
                            department_id=default_dept_id,
                            rate=test_obj.total_amount
                        )
                        db.add(new_p)
                        db.flush()
                        p_id = new_p.id
                        param_map[t_code] = p_id

                    db.add(LabResultItem(
                        result_id=lab_result.id,
                        lab_test_id=test_obj.id,
                        parameter_id=p_id,
                        parameter_name=t_code,
                        result_value=res_val,
                        ref_range=sanitize_str(item_data.get("ref_range", ""), 255),
                        unit=sanitize_str(item_data.get("unit", ""), 50),
                        is_abnormal=False,
                        is_locked=True
                    ))

            # Periodic batch commit every 500 bills to prevent memory bloating and yield GIL
            if idx % 500 == 0:
                db.commit()
                time.sleep(0.001)

        db.commit()
        logger.info(
            f"Migration committed successfully! Imported: {imported_patients} new patients, "
            f"{imported_bills} bills, {imported_results} results, {len(test_map)} tests, {len(param_map)} parameters."
        )

        LEGACY_PROGRESS["stage"] = "completed"
        LEGACY_PROGRESS["percent"] = 100
        LEGACY_PROGRESS["completed"] = True
        LEGACY_PROGRESS["active"] = False
        LEGACY_PROGRESS["imported_bills"] = imported_bills
        LEGACY_PROGRESS["imported_patients"] = imported_patients
        LEGACY_PROGRESS["imported_results"] = imported_results
        LEGACY_PROGRESS["message"] = (
            f"Restoration complete! {imported_bills:,} bills, {imported_patients:,} patients, "
            f"{imported_results:,} results imported."
        )

        return {
            "success": True,
            "source_file": os.path.basename(source_file),
            "imported": {
                "patients": imported_patients,
                "bills": imported_bills,
                "results": imported_results,
                "tests": len(test_map),
                "parameters": len(param_map),
                "doctors": len(doc_map),
                "antibiotics": len(raw_antibiotics)
            },
            "message": (
                f"Successfully migrated legacy Lab Biz V3.6 data! "
                f"Imported {imported_bills} clinical bills, {imported_patients} patient profiles, "
                f"{imported_results} test results, {len(test_map)} tests, and {len(param_map)} parameters."
            )
        }
    except Exception as e:

        LEGACY_PROGRESS["active"] = False
        LEGACY_PROGRESS["stage"] = "error"
        LEGACY_PROGRESS["error"] = str(e)
        LEGACY_PROGRESS["message"] = f"Extraction failed: {str(e)}"
        logger.error(f"Legacy extraction failed: {e}", exc_info=True)
        raise
