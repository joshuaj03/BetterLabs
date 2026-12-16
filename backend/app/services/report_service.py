"""Report Service for BetterLab.

Generates diagnostic laboratory business intelligence, financial summaries,
test volume analysis, doctor referral breakdowns, and longitudinal patient histories.
Leverages high-performance SQL aggregations and native OpenPyXL spreadsheet exports.
"""

import io
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, or_, desc, asc

import openpyxl
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE

from app.models.bill import Bill, BillItem
from app.models.patient import Patient
from app.models.doctor import Doctor
from app.models.lab_test import LabTest
from app.models.department import Department
from app.models.result import LabResult, LabResultItem


def _clean_str(val: Any) -> str:
    """Sanitize strings by stripping XML-illegal control characters for OpenPyXL."""
    if val is None:
        return ""
    return ILLEGAL_CHARACTERS_RE.sub("", str(val))



def _parse_date_bounds(start_date: Optional[str], end_date: Optional[str]):
    """Safely parse YYYY-MM-DD into start-of-day and end-of-day datetimes."""
    s_dt = None
    e_dt = None
    if start_date:
        try:
            s_dt = datetime.strptime(start_date.strip(), "%Y-%m-%d").replace(hour=0, minute=0, second=0, microsecond=0)
        except Exception:
            s_dt = None
    if end_date:
        try:
            e_dt = datetime.strptime(end_date.strip(), "%Y-%m-%d").replace(hour=23, minute=59, second=59, microsecond=999999)
        except Exception:
            e_dt = None
    return s_dt, e_dt


# ==============================================================================
# 1. BILL-WISE SUMMARY REPORT
# ==============================================================================

def get_bill_summary_report(
    db: Session,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    doctor_id: Optional[int] = None,
    payment_mode: Optional[str] = None,
    is_due_only: bool = False,
    limit: int = 2000,
) -> Dict[str, Any]:
    """Retrieve bill summary list with financial KPIs."""
    s_dt, e_dt = _parse_date_bounds(start_date, end_date)

    base_filter = [Bill.is_cancelled == False]
    if s_dt:
        base_filter.append(func.coalesce(Bill.bill_date, Bill.created_at) >= s_dt)
    if e_dt:
        base_filter.append(func.coalesce(Bill.bill_date, Bill.created_at) <= e_dt)
    if doctor_id:
        base_filter.append(Bill.doctor_id == doctor_id)
    if payment_mode and payment_mode != "All":
        base_filter.append(Bill.payment_mode.ilike(f"%{payment_mode}%"))
    if is_due_only:
        base_filter.append(Bill.due_amount > 0)

    # 1. Fast SQL aggregates for KPIs
    kpi_query = db.query(
        func.count(Bill.id).label("total_bills"),
        func.coalesce(func.sum(Bill.sub_total), 0.0).label("total_gross"),
        func.coalesce(func.sum(Bill.discount), 0.0).label("total_discount"),
        func.coalesce(func.sum(Bill.syringe_amount), 0.0).label("total_syringe"),
        func.coalesce(func.sum(Bill.total_amount), 0.0).label("total_net"),
        func.coalesce(func.sum(Bill.paid_amount), 0.0).label("total_paid"),
        func.coalesce(func.sum(Bill.due_amount), 0.0).label("total_due"),
    ).filter(*base_filter)

    kpi_row = kpi_query.first()

    # Payment mode breakdown
    pm_rows = (
        db.query(
            Bill.payment_mode,
            func.coalesce(func.sum(Bill.paid_amount), 0.0).label("paid_sum"),
        )
        .filter(*base_filter)
        .group_by(Bill.payment_mode)
        .all()
    )

    cash_total = 0.0
    upi_total = 0.0
    card_total = 0.0
    for pm_name, p_sum in pm_rows:
        pm_str = (pm_name or "").lower()
        if "cash" in pm_str:
            cash_total += float(p_sum or 0.0)
        elif any(x in pm_str for x in ["upi", "gpay", "phonepe"]):
            upi_total += float(p_sum or 0.0)
        elif "card" in pm_str:
            card_total += float(p_sum or 0.0)

    # 2. Fetch bill items up to limit
    bills = (
        db.query(Bill)
        .options(joinedload(Bill.patient), joinedload(Bill.items))
        .filter(*base_filter)
        .order_by(desc(func.coalesce(Bill.bill_date, Bill.created_at)), desc(Bill.bill_no))
        .limit(limit)
        .all()
    )

    items = []
    for b in bills:
        p = b.patient
        test_names = [it.test_code or it.test_name for it in (b.items or [])]
        summary_str = ", ".join(test_names[:4])
        if len(test_names) > 4:
            summary_str += f" (+{len(test_names) - 4} more)"

        items.append({
            "id": b.id,
            "bill_no": b.bill_no,
            "created_at": b.bill_date or b.created_at,
            "patient_id": b.patient_id,
            "patient_name": p.name if p else "Unknown",
            "age_display": p.age_display if p else "",
            "gender": p.gender if p else "",
            "phone": p.phone if p else "",
            "doctor_id": b.doctor_id,
            "doctor_name": b.doctor_name or "SELF",
            "sub_total": round(float(b.sub_total or 0.0), 2),
            "syringe_amount": round(float(b.syringe_amount or 0.0), 2),
            "discount": round(float(b.discount or 0.0), 2),
            "total_amount": round(float(b.total_amount or 0.0), 2),
            "paid_amount": round(float(b.paid_amount or 0.0), 2),
            "due_amount": round(float(b.due_amount or 0.0), 2),
            "payment_mode": b.payment_mode,
            "status": b.status,
            "tests_count": len(b.items or []),
            "test_names_summary": summary_str,
        })

    return {
        "start_date": start_date,
        "end_date": end_date,
        "total_bills": kpi_row.total_bills if kpi_row else len(bills),
        "total_gross": round(float(kpi_row.total_gross or 0.0), 2) if kpi_row else 0.0,
        "total_discount": round(float(kpi_row.total_discount or 0.0), 2) if kpi_row else 0.0,
        "total_syringe": round(float(kpi_row.total_syringe or 0.0), 2) if kpi_row else 0.0,
        "total_net": round(float(kpi_row.total_net or 0.0), 2) if kpi_row else 0.0,
        "total_paid": round(float(kpi_row.total_paid or 0.0), 2) if kpi_row else 0.0,
        "total_due": round(float(kpi_row.total_due or 0.0), 2) if kpi_row else 0.0,
        "cash_total": round(cash_total, 2),
        "upi_total": round(upi_total, 2),
        "card_total": round(card_total, 2),
        "due_total": round(float(kpi_row.total_due or 0.0), 2) if kpi_row else 0.0,
        "items": items,
    }


# ==============================================================================
# 2. BILL DETAILS REPORT (WITH ITEMIZED TESTS)
# ==============================================================================

def get_bill_details_report(
    db: Session,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    doctor_id: Optional[int] = None,
    department_id: Optional[int] = None,
    test_class: Optional[str] = None,
    payment_mode: Optional[str] = None,
    limit: int = 1000,
) -> Dict[str, Any]:
    """Retrieve bill details including itemized test breakdown."""
    s_dt, e_dt = _parse_date_bounds(start_date, end_date)

    query = (
        db.query(Bill)
        .options(
            joinedload(Bill.patient),
            joinedload(Bill.items).joinedload(BillItem.lab_test).joinedload(LabTest.department)
        )
        .filter(Bill.is_cancelled == False)
    )

    if s_dt:
        query = query.filter(func.coalesce(Bill.bill_date, Bill.created_at) >= s_dt)
    if e_dt:
        query = query.filter(func.coalesce(Bill.bill_date, Bill.created_at) <= e_dt)
    if doctor_id:
        query = query.filter(Bill.doctor_id == doctor_id)
    if payment_mode and payment_mode != "All":
        query = query.filter(Bill.payment_mode.ilike(f"%{payment_mode}%"))

    bills = query.order_by(desc(func.coalesce(Bill.bill_date, Bill.created_at)), desc(Bill.bill_no)).limit(limit).all()

    total_gross = 0.0
    total_discount = 0.0
    total_net = 0.0
    total_paid = 0.0
    total_due = 0.0
    total_tests_conducted = 0

    items = []
    for b in bills:
        p = b.patient
        raw_items = b.items or []

        filtered_items = []
        for it in raw_items:
            lt = it.lab_test
            dept_name = lt.department.name if (lt and lt.department) else ""
            d_id = lt.department_id if lt else None
            t_class = it.test_class or (lt.test_class if lt else "Routine test")

            if department_id and d_id != department_id:
                continue
            if test_class and test_class != "All" and t_class != test_class:
                continue

            filtered_items.append({
                "test_code": it.test_code,
                "test_name": it.test_name,
                "test_class": t_class,
                "department_name": dept_name,
                "rate": round(float(it.rate or 0.0), 2),
            })

        if (department_id or (test_class and test_class != "All")) and not filtered_items:
            continue

        total_gross += float(b.sub_total or 0.0)
        total_discount += float(b.discount or 0.0)
        total_net += float(b.total_amount or 0.0)
        total_paid += float(b.paid_amount or 0.0)
        total_due += float(b.due_amount or 0.0)
        total_tests_conducted += len(filtered_items)

        items.append({
            "id": b.id,
            "bill_no": b.bill_no,
            "created_at": b.bill_date or b.created_at,
            "patient_id": b.patient_id,
            "patient_name": p.name if p else "Unknown",
            "age_display": p.age_display if p else "",
            "gender": p.gender if p else "",
            "phone": p.phone if p else "",
            "doctor_name": b.doctor_name or "SELF",
            "payment_mode": b.payment_mode,
            "sub_total": round(float(b.sub_total or 0.0), 2),
            "syringe_amount": round(float(b.syringe_amount or 0.0), 2),
            "discount": round(float(b.discount or 0.0), 2),
            "total_amount": round(float(b.total_amount or 0.0), 2),
            "paid_amount": round(float(b.paid_amount or 0.0), 2),
            "due_amount": round(float(b.due_amount or 0.0), 2),
            "status": b.status,
            "tests": filtered_items,
        })

    return {
        "start_date": start_date,
        "end_date": end_date,
        "total_bills": len(items),
        "total_tests_conducted": total_tests_conducted,
        "total_gross": round(total_gross, 2),
        "total_discount": round(total_discount, 2),
        "total_net": round(total_net, 2),
        "total_paid": round(total_paid, 2),
        "total_due": round(total_due, 2),
        "items": items,
    }


# ==============================================================================
# 3. TEST-WISE VOLUME & REVENUE REPORT (HIGH-SPEED SQL GROUP BY)
# ==============================================================================

def get_test_wise_report(
    db: Session,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    test_id: Optional[int] = None,
    department_id: Optional[int] = None,
    test_class: Optional[str] = None,
) -> Dict[str, Any]:
    """Retrieve test frequency, volume, and revenue breakdown using SQL GROUP BY."""
    s_dt, e_dt = _parse_date_bounds(start_date, end_date)

    query = (
        db.query(
            BillItem.lab_test_id,
            BillItem.test_code,
            BillItem.test_name,
            LabTest.department_id,
            func.coalesce(Department.name, "").label("department_name"),
            BillItem.test_class,
            func.count(BillItem.id).label("count"),
            func.coalesce(func.sum(BillItem.rate), 0.0).label("total_revenue"),
            func.max(BillItem.rate).label("unit_rate"),
        )
        .join(Bill, BillItem.bill_id == Bill.id)
        .join(LabTest, BillItem.lab_test_id == LabTest.id)
        .outerjoin(Department, LabTest.department_id == Department.id)
        .filter(Bill.is_cancelled == False)
    )

    if s_dt:
        query = query.filter(func.coalesce(Bill.bill_date, Bill.created_at) >= s_dt)
    if e_dt:
        query = query.filter(func.coalesce(Bill.bill_date, Bill.created_at) <= e_dt)
    if test_id:
        query = query.filter(BillItem.lab_test_id == test_id)
    if department_id:
        query = query.filter(LabTest.department_id == department_id)
    if test_class and test_class != "All":
        query = query.filter(
            or_(BillItem.test_class == test_class, LabTest.test_class == test_class)
        )

    rows = (
        query.group_by(
            BillItem.lab_test_id,
            BillItem.test_code,
            BillItem.test_name,
            LabTest.department_id,
            Department.name,
            BillItem.test_class,
        )
        .order_by(desc(func.count(BillItem.id)))
        .all()
    )

    items = []
    total_tests_count = 0
    routine_count = 0
    special_count = 0
    total_rev = 0.0
    routine_rev = 0.0
    special_rev = 0.0

    for r in rows:
        cnt = int(r.count or 0)
        rev = float(r.total_revenue or 0.0)
        t_class = r.test_class or "Routine test"

        total_tests_count += cnt
        total_rev += rev
        if t_class == "Special test":
            special_count += cnt
            special_rev += rev
        else:
            routine_count += cnt
            routine_rev += rev

        items.append({
            "test_id": r.lab_test_id,
            "test_code": r.test_code,
            "test_name": r.test_name,
            "department_id": r.department_id,
            "department_name": r.department_name,
            "test_class": t_class,
            "unit_rate": round(float(r.unit_rate or 0.0), 2),
            "count": cnt,
            "total_revenue": round(rev, 2),
            "recent_patients": [],
        })

    return {
        "start_date": start_date,
        "end_date": end_date,
        "total_tests_count": total_tests_count,
        "routine_tests_count": routine_count,
        "special_tests_count": special_count,
        "total_test_revenue": round(total_rev, 2),
        "routine_revenue": round(routine_rev, 2),
        "special_revenue": round(special_rev, 2),
        "items": items,
    }


# ==============================================================================
# 4. DOCTOR-WISE REFERRAL REPORT (HIGH-SPEED SQL GROUP BY)
# ==============================================================================

def get_doctor_wise_report(
    db: Session,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    doctor_id: Optional[int] = None,
) -> Dict[str, Any]:
    """Retrieve referral volume, patient count, and revenue per doctor using SQL GROUP BY."""
    s_dt, e_dt = _parse_date_bounds(start_date, end_date)

    query = (
        db.query(
            Bill.doctor_id,
            func.coalesce(Bill.doctor_name, Doctor.name, "SELF").label("doctor_name"),
            func.coalesce(Doctor.hospital, "").label("hospital_clinic"),
            func.count(Bill.id).label("patient_count"),
            func.coalesce(func.sum(Bill.total_amount), 0.0).label("total_billed"),
        )
        .outerjoin(Doctor, Bill.doctor_id == Doctor.id)
        .filter(Bill.is_cancelled == False)
    )

    if s_dt:
        query = query.filter(func.coalesce(Bill.bill_date, Bill.created_at) >= s_dt)
    if e_dt:
        query = query.filter(func.coalesce(Bill.bill_date, Bill.created_at) <= e_dt)
    if doctor_id:
        query = query.filter(Bill.doctor_id == doctor_id)

    rows = (
        query.group_by(
            Bill.doctor_id,
            func.coalesce(Bill.doctor_name, Doctor.name, "SELF"),
            func.coalesce(Doctor.hospital, ""),
        )
        .order_by(desc(func.count(Bill.id)))
        .all()
    )

    items = []
    total_patients_referred = 0
    total_rev = 0.0

    for r in rows:
        p_cnt = int(r.patient_count or 0)
        b_sum = float(r.total_billed or 0.0)
        total_patients_referred += p_cnt
        total_rev += b_sum

        items.append({
            "doctor_id": r.doctor_id or 0,
            "doctor_name": r.doctor_name,
            "hospital_clinic": r.hospital_clinic,
            "patient_count": p_cnt,
            "total_billed_amount": round(b_sum, 2),
            "routine_count": 0,
            "special_count": 0,
            "recent_bills": [],
        })

    return {
        "start_date": start_date,
        "end_date": end_date,
        "total_doctors_count": len(items),
        "total_patients_referred": total_patients_referred,
        "total_referred_revenue": round(total_rev, 2),
        "items": items,
    }


# ==============================================================================
# 5. PATIENT-WISE HISTORY & SUMMARY REPORT (HIGH-SPEED SQL GROUP BY)
# ==============================================================================

def get_patient_wise_report(
    db: Session,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    search: Optional[str] = None,
    patient_id: Optional[int] = None,
) -> Dict[str, Any]:
    """Retrieve patient diagnostic history or period aggregate summary."""
    s_dt, e_dt = _parse_date_bounds(start_date, end_date)

    # If specific patient or search term is given, fetch full clinical timeline
    if patient_id or (search and len(search.strip()) >= 2):
        p_query = db.query(Patient)
        if patient_id:
            target_patient = p_query.filter(Patient.id == patient_id).first()
        else:
            term = f"%{search.strip()}%"
            if search.strip().isdigit() and len(search.strip()) >= 4:
                bill_match = db.query(Bill).filter(Bill.bill_no == int(search.strip())).first()
                if bill_match:
                    target_patient = bill_match.patient
                else:
                    target_patient = p_query.filter(or_(Patient.name.ilike(term), Patient.phone.ilike(term))).first()
            else:
                target_patient = p_query.filter(or_(Patient.name.ilike(term), Patient.phone.ilike(term))).first()

        if target_patient:
            bills = (
                db.query(Bill)
                .options(
                    joinedload(Bill.items),
                    joinedload(Bill.results).joinedload(LabResult.items),
                )
                .filter(Bill.patient_id == target_patient.id, Bill.is_cancelled == False)
                .order_by(desc(func.coalesce(Bill.bill_date, Bill.created_at)))
                .limit(50)
                .all()
            )

            total_spent = sum(float(b.total_amount or 0.0) for b in bills)

            visits = []
            for b in bills:
                test_names = [it.test_name for it in (b.items or [])]
                tests_summary = ", ".join(test_names)

                has_res = False
                res_status = None
                tech_name = None
                abnormal_count = 0
                observations = []

                if b.results:
                    res = b.results[0] if isinstance(b.results, list) else b.results
                    has_res = True
                    res_status = res.status
                    tech_name = res.technician_name
                    for r_item in (res.items or []):
                        if r_item.is_abnormal:
                            abnormal_count += 1
                        observations.append({
                            "parameter_name": r_item.parameter_name,
                            "result_value": r_item.result_value,
                            "unit": r_item.unit or "",
                            "ref_range": r_item.ref_range or "",
                            "is_abnormal": r_item.is_abnormal,
                        })

                visits.append({
                    "bill_id": b.id,
                    "bill_no": b.bill_no,
                    "bill_date": b.bill_date or b.created_at,
                    "doctor_name": b.doctor_name or "SELF",
                    "total_amount": round(float(b.total_amount or 0.0), 2),
                    "paid_amount": round(float(b.paid_amount or 0.0), 2),
                    "due_amount": round(float(b.due_amount or 0.0), 2),
                    "payment_mode": b.payment_mode,
                    "tests_summary": tests_summary,
                    "has_results": has_res,
                    "result_status": res_status,
                    "technician_name": tech_name,
                    "abnormal_count": abnormal_count,
                    "observations": observations,
                })

            return {
                "start_date": start_date,
                "end_date": end_date,
                "search": search,
                "selected_patient": {
                    "id": target_patient.id,
                    "name": target_patient.name,
                    "age_display": target_patient.age_display,
                    "gender": target_patient.gender,
                    "phone": target_patient.phone or "",
                    "address": target_patient.address or "",
                    "blood_group": target_patient.blood_group or "",
                },
                "total_visits": len(visits),
                "total_spent": round(total_spent, 2),
                "visits": visits,
                "patients_summary": [],
            }

    # Otherwise return high-speed SQL aggregate list of top patients
    query = (
        db.query(
            Bill.patient_id,
            Patient.name.label("patient_name"),
            Patient.age_display,
            Patient.gender,
            func.coalesce(Patient.phone, "").label("phone"),
            func.count(Bill.id).label("total_visits"),
            func.coalesce(func.sum(Bill.total_amount), 0.0).label("total_billed"),
            func.max(func.coalesce(Bill.bill_date, Bill.created_at)).label("last_visit"),
            func.min(func.coalesce(Bill.bill_date, Bill.created_at)).label("first_visit"),
        )
        .join(Patient, Bill.patient_id == Patient.id)
        .filter(Bill.is_cancelled == False)
    )

    if s_dt:
        query = query.filter(func.coalesce(Bill.bill_date, Bill.created_at) >= s_dt)
    if e_dt:
        query = query.filter(func.coalesce(Bill.bill_date, Bill.created_at) <= e_dt)

    rows = (
        query.group_by(
            Bill.patient_id,
            Patient.name,
            Patient.age_display,
            Patient.gender,
            Patient.phone,
        )
        .order_by(desc(func.count(Bill.id)), desc(func.sum(Bill.total_amount)))
        .limit(300)
        .all()
    )

    patients_summary = []
    total_visits = 0
    total_spent = 0.0

    for r in rows:
        v_cnt = int(r.total_visits or 0)
        b_sum = float(r.total_billed or 0.0)
        total_visits += v_cnt
        total_spent += b_sum

        lv_str = r.last_visit.strftime("%d-%b-%Y") if r.last_visit else None
        fv_str = r.first_visit.strftime("%d-%b-%Y") if r.first_visit else None

        patients_summary.append({
            "patient_id": r.patient_id,
            "patient_name": r.patient_name,
            "age_display": r.age_display,
            "gender": r.gender,
            "phone": r.phone,
            "total_visits": v_cnt,
            "total_tests": 0,
            "total_billed": round(b_sum, 2),
            "first_visit": fv_str,
            "last_visit": lv_str,
        })

    return {
        "start_date": start_date,
        "end_date": end_date,
        "search": search,
        "selected_patient": None,
        "total_visits": total_visits,
        "total_spent": round(total_spent, 2),
        "visits": [],
        "patients_summary": patients_summary,
    }


# ==============================================================================
# 6. DASHBOARD LIVE STATS
# ==============================================================================

def get_dashboard_live_stats(db: Session) -> Dict[str, Any]:
    """Retrieve real-time KPI metrics and recent bills for the dashboard."""
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = datetime.now(timezone.utc).replace(hour=23, minute=59, second=59, microsecond=999999)

    today_bills = (
        db.query(Bill)
        .options(joinedload(Bill.patient), joinedload(Bill.items))
        .filter(
            Bill.is_cancelled == False,
            func.coalesce(Bill.bill_date, Bill.created_at) >= today_start,
            func.coalesce(Bill.bill_date, Bill.created_at) <= today_end,
        )
        .all()
    )

    today_billed = len(today_bills)
    today_collection = sum(float(b.paid_amount or 0.0) for b in today_bills)
    today_due = sum(float(b.due_amount or 0.0) for b in today_bills)

    outsourced_tests = 0
    for b in today_bills:
        for it in (b.items or []):
            if it.test_class == "Special test":
                outsourced_tests += 1

    pending_results = (
        db.query(func.count(LabResult.id))
        .filter(LabResult.status.in_(["Draft", "Pending"]))
        .scalar()
        or 0
    )

    recent_bills_query = (
        db.query(Bill)
        .options(joinedload(Bill.patient), joinedload(Bill.items))
        .filter(Bill.is_cancelled == False)
        .order_by(desc(func.coalesce(Bill.bill_date, Bill.created_at)), desc(Bill.bill_no))
        .limit(10)
        .all()
    )

    recent_bills = []
    for b in recent_bills_query:
        p = b.patient
        test_names = [it.test_code or it.test_name for it in (b.items or [])]
        summary_str = ", ".join(test_names[:3])
        if len(test_names) > 3:
            summary_str += f" (+{len(test_names) - 3})"

        dt = b.bill_date or b.created_at
        recent_bills.append({
            "key": str(b.id),
            "billNo": str(b.bill_no),
            "time": dt.strftime("%I:%M %p") if dt else "",
            "date": dt.strftime("%d-%b-%Y") if dt else "",
            "patient": p.name if p else "Unknown",
            "doctor": b.doctor_name or "SELF",
            "tests": summary_str or "No tests",
            "amount": round(float(b.total_amount or 0.0), 2),
            "status": b.status,
        })

    return {
        "today_billed": today_billed,
        "today_collection": round(today_collection, 2),
        "today_due": round(today_due, 2),
        "pending_results": pending_results,
        "outsourced_tests": outsourced_tests,
        "recent_bills": recent_bills,
    }


# ==============================================================================
# 7. EXCEL SPREADSHEET EXPORT HELPERS (OPENPYXL)
# ==============================================================================

def _apply_header_styling(ws, header_row_idx: int, col_count: int, header_bg: str = "0284C7"):
    font = Font(name="Segoe UI", size=11, bold=True, color="FFFFFF")
    fill = PatternFill(start_color=header_bg, end_color=header_bg, fill_type="solid")
    border = Border(
        left=Side(style="thin", color="CBD5E1"),
        right=Side(style="thin", color="CBD5E1"),
        top=Side(style="thin", color="CBD5E1"),
        bottom=Side(style="thin", color="CBD5E1"),
    )
    for col in range(1, col_count + 1):
        cell = ws.cell(row=header_row_idx, column=col)
        cell.font = font
        cell.fill = fill
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = border
    ws.row_dimensions[header_row_idx].height = 28


def _auto_fit_columns(ws, max_cols: int):
    for col in range(1, max_cols + 1):
        col_letter = get_column_letter(col)
        max_len = 0
        for row in range(1, ws.max_row + 1):
            val = ws.cell(row=row, column=col).value
            if val is not None:
                max_len = max(max_len, len(str(val)))
        ws.column_dimensions[col_letter].width = max(max_len + 3, 12)


def generate_bill_summary_excel(report_data: Dict[str, Any]) -> io.BytesIO:
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Bill Summary"

    ws.merge_cells("A1:K1")
    ws["A1"] = "TDC MEDICAL LABORATORY — LAB BILL SUMMARY REPORT"
    ws["A1"].font = Font(name="Segoe UI", size=14, bold=True, color="0F172A")
    ws["A1"].alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 30

    period_str = f"Period: {report_data.get('start_date') or 'All Time'} to {report_data.get('end_date') or 'Present'}"
    ws.merge_cells("A2:K2")
    ws["A2"] = period_str
    ws["A2"].font = Font(name="Segoe UI", size=10, italic=True, color="475569")
    ws["A2"].alignment = Alignment(horizontal="center", vertical="center")

    headers = [
        "Bill #", "Date & Time", "Patient Name", "Age / Gender", "Phone",
        "Doctor", "Gross (₹)", "Discount (₹)", "Net Amount (₹)", "Paid (₹)", "Due (₹)", "Payment Mode"
    ]
    header_row = 4
    for c_idx, h in enumerate(headers, 1):
        ws.cell(row=header_row, column=c_idx, value=h)
    _apply_header_styling(ws, header_row, len(headers))

    row_idx = 5
    thin_border = Border(
        left=Side(style="thin", color="E2E8F0"),
        right=Side(style="thin", color="E2E8F0"),
        top=Side(style="thin", color="E2E8F0"),
        bottom=Side(style="thin", color="E2E8F0"),
    )

    for item in report_data.get("items", []):
        dt_str = item["created_at"].strftime("%d-%b-%Y %I:%M %p") if isinstance(item["created_at"], datetime) else str(item["created_at"])
        ws.cell(row=row_idx, column=1, value=item["bill_no"])
        ws.cell(row=row_idx, column=2, value=_clean_str(dt_str))
        ws.cell(row=row_idx, column=3, value=_clean_str(item["patient_name"]))
        ws.cell(row=row_idx, column=4, value=_clean_str(f"{item.get('age_display', '')} / {item.get('gender', '')}"))
        ws.cell(row=row_idx, column=5, value=_clean_str(item.get("phone", "")))
        ws.cell(row=row_idx, column=6, value=_clean_str(item["doctor_name"]))
        ws.cell(row=row_idx, column=7, value=item["sub_total"])
        ws.cell(row=row_idx, column=8, value=item["discount"])
        ws.cell(row=row_idx, column=9, value=item["total_amount"])
        ws.cell(row=row_idx, column=10, value=item["paid_amount"])
        ws.cell(row=row_idx, column=11, value=item["due_amount"])
        ws.cell(row=row_idx, column=12, value=_clean_str(item["payment_mode"]))

        for col in range(1, len(headers) + 1):
            cell = ws.cell(row=row_idx, column=col)
            cell.border = thin_border
            if col in [7, 8, 9, 10, 11]:
                cell.number_format = "#,##0.00"
                cell.alignment = Alignment(horizontal="right")
            elif col == 1:
                cell.alignment = Alignment(horizontal="center")
        row_idx += 1

    ws.cell(row=row_idx, column=1, value="TOTAL")
    ws.cell(row=row_idx, column=7, value=report_data.get("total_gross", 0.0))
    ws.cell(row=row_idx, column=8, value=report_data.get("total_discount", 0.0))
    ws.cell(row=row_idx, column=9, value=report_data.get("total_net", 0.0))
    ws.cell(row=row_idx, column=10, value=report_data.get("total_paid", 0.0))
    ws.cell(row=row_idx, column=11, value=report_data.get("total_due", 0.0))

    total_fill = PatternFill(start_color="F1F5F9", end_color="F1F5F9", fill_type="solid")
    for col in range(1, len(headers) + 1):
        cell = ws.cell(row=row_idx, column=col)
        cell.font = Font(name="Segoe UI", size=11, bold=True)
        cell.fill = total_fill
        cell.border = thin_border
        if col in [7, 8, 9, 10, 11]:
            cell.number_format = "#,##0.00"
            cell.alignment = Alignment(horizontal="right")

    _auto_fit_columns(ws, len(headers))

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return buf


def generate_test_wise_excel(report_data: Dict[str, Any]) -> io.BytesIO:
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Test-Wise Report"

    ws.merge_cells("A1:G1")
    ws["A1"] = "TDC MEDICAL LABORATORY — TEST-WISE VOLUME & REVENUE REPORT"
    ws["A1"].font = Font(name="Segoe UI", size=14, bold=True, color="0F172A")
    ws["A1"].alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 30

    period_str = f"Period: {report_data.get('start_date') or 'All Time'} to {report_data.get('end_date') or 'Present'}"
    ws.merge_cells("A2:G2")
    ws["A2"] = period_str
    ws["A2"].font = Font(name="Segoe UI", size=10, italic=True, color="475569")
    ws["A2"].alignment = Alignment(horizontal="center", vertical="center")

    headers = ["Test Code", "Test Name", "Department", "Classification", "Unit Rate (₹)", "Volume (Count)", "Total Revenue (₹)"]
    header_row = 4
    for c_idx, h in enumerate(headers, 1):
        ws.cell(row=header_row, column=c_idx, value=h)
    _apply_header_styling(ws, header_row, len(headers), header_bg="6366F1")

    row_idx = 5
    thin_border = Border(
        left=Side(style="thin", color="E2E8F0"),
        right=Side(style="thin", color="E2E8F0"),
        top=Side(style="thin", color="E2E8F0"),
        bottom=Side(style="thin", color="E2E8F0"),
    )

    for item in report_data.get("items", []):
        ws.cell(row=row_idx, column=1, value=_clean_str(item["test_code"]))
        ws.cell(row=row_idx, column=2, value=_clean_str(item["test_name"]))
        ws.cell(row=row_idx, column=3, value=_clean_str(item["department_name"]))
        ws.cell(row=row_idx, column=4, value=_clean_str(item["test_class"]))
        ws.cell(row=row_idx, column=5, value=item["unit_rate"])
        ws.cell(row=row_idx, column=6, value=item["count"])
        ws.cell(row=row_idx, column=7, value=item["total_revenue"])

        for col in range(1, len(headers) + 1):
            cell = ws.cell(row=row_idx, column=col)
            cell.border = thin_border
            if col in [5, 7]:
                cell.number_format = "#,##0.00"
                cell.alignment = Alignment(horizontal="right")
            elif col == 6:
                cell.alignment = Alignment(horizontal="center")
        row_idx += 1

    ws.cell(row=row_idx, column=1, value="TOTAL")
    ws.cell(row=row_idx, column=6, value=report_data.get("total_tests_count", 0))
    ws.cell(row=row_idx, column=7, value=report_data.get("total_test_revenue", 0.0))

    total_fill = PatternFill(start_color="F1F5F9", end_color="F1F5F9", fill_type="solid")
    for col in range(1, len(headers) + 1):
        cell = ws.cell(row=row_idx, column=col)
        cell.font = Font(name="Segoe UI", size=11, bold=True)
        cell.fill = total_fill
        cell.border = thin_border
        if col in [5, 7]:
            cell.number_format = "#,##0.00"
            cell.alignment = Alignment(horizontal="right")
        elif col == 6:
            cell.alignment = Alignment(horizontal="center")

    _auto_fit_columns(ws, len(headers))

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return buf


def generate_doctor_wise_excel(report_data: Dict[str, Any]) -> io.BytesIO:
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Doctor-Wise Report"

    ws.merge_cells("A1:F1")
    ws["A1"] = "TDC MEDICAL LABORATORY — DOCTOR REFERRAL REPORT"
    ws["A1"].font = Font(name="Segoe UI", size=14, bold=True, color="0F172A")
    ws["A1"].alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 30

    period_str = f"Period: {report_data.get('start_date') or 'All Time'} to {report_data.get('end_date') or 'Present'}"
    ws.merge_cells("A2:F2")
    ws["A2"] = period_str
    ws["A2"].font = Font(name="Segoe UI", size=10, italic=True, color="475569")
    ws["A2"].alignment = Alignment(horizontal="center", vertical="center")

    headers = ["Doctor Name", "Hospital / Clinic", "Patients Referred", "Routine Tests", "Special Tests", "Total Billed (₹)"]
    header_row = 4
    for c_idx, h in enumerate(headers, 1):
        ws.cell(row=header_row, column=c_idx, value=h)
    _apply_header_styling(ws, header_row, len(headers), header_bg="0D9488")

    row_idx = 5
    thin_border = Border(
        left=Side(style="thin", color="E2E8F0"),
        right=Side(style="thin", color="E2E8F0"),
        top=Side(style="thin", color="E2E8F0"),
        bottom=Side(style="thin", color="E2E8F0"),
    )

    for item in report_data.get("items", []):
        ws.cell(row=row_idx, column=1, value=_clean_str(item["doctor_name"]))
        ws.cell(row=row_idx, column=2, value=_clean_str(item.get("hospital_clinic", "")))
        ws.cell(row=row_idx, column=3, value=item["patient_count"])
        ws.cell(row=row_idx, column=4, value=item["routine_count"])
        ws.cell(row=row_idx, column=5, value=item["special_count"])
        ws.cell(row=row_idx, column=6, value=item["total_billed_amount"])

        for col in range(1, len(headers) + 1):
            cell = ws.cell(row=row_idx, column=col)
            cell.border = thin_border
            if col == 6:
                cell.number_format = "#,##0.00"
                cell.alignment = Alignment(horizontal="right")
            elif col in [3, 4, 5]:
                cell.alignment = Alignment(horizontal="center")
        row_idx += 1

    ws.cell(row=row_idx, column=1, value="TOTAL")
    ws.cell(row=row_idx, column=3, value=report_data.get("total_patients_referred", 0))
    ws.cell(row=row_idx, column=6, value=report_data.get("total_referred_revenue", 0.0))

    total_fill = PatternFill(start_color="F1F5F9", end_color="F1F5F9", fill_type="solid")
    for col in range(1, len(headers) + 1):
        cell = ws.cell(row=row_idx, column=col)
        cell.font = Font(name="Segoe UI", size=11, bold=True)
        cell.fill = total_fill
        cell.border = thin_border
        if col == 6:
            cell.number_format = "#,##0.00"
            cell.alignment = Alignment(horizontal="right")
        elif col in [3, 4, 5]:
            cell.alignment = Alignment(horizontal="center")

    _auto_fit_columns(ws, len(headers))

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return buf
