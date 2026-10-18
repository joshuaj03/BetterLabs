"""Report API Endpoints for BetterLab.

Exposes endpoints for:
1. Bill-Wise Summary Report (JSON + Excel export)
2. Bill Details Report with Itemized Tests (JSON + Excel export)
3. Test-Wise Volume and Revenue Analysis (JSON + Excel export)
4. Doctor-Wise Referral Analysis (JSON + Excel export)
5. Patient-Wise History & Multi-Visit Tracking
6. Real-Time Dashboard KPI Metrics
"""

from typing import Optional
from fastapi import APIRouter, Depends, Query, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.report import (
    BillSummaryReportOut,
    BillDetailsReportOut,
    TestWiseReportOut,
    DoctorWiseReportOut,
    PatientWiseHistoryOut,
    DashboardLiveStatsOut,
)
from app.services import report_service

router = APIRouter()


# ==============================================================================
# 1. BILL-WISE SUMMARY REPORT
# ==============================================================================

@router.get("/bill-summary", response_model=BillSummaryReportOut)
def get_bill_summary(
    start_date: Optional[str] = Query(None, description="Start Date YYYY-MM-DD"),
    end_date: Optional[str] = Query(None, description="End Date YYYY-MM-DD"),
    doctor_id: Optional[int] = Query(None, description="Filter by referring doctor ID"),
    payment_mode: Optional[str] = Query(None, description="Filter by payment mode (Cash, UPI, Card, Due)"),
    is_due_only: bool = Query(False, description="Filter only bills with outstanding balance"),
    db: Session = Depends(get_db),
):
    """Retrieve filtered bill-wise financial summary report."""
    return report_service.get_bill_summary_report(
        db=db,
        start_date=start_date,
        end_date=end_date,
        doctor_id=doctor_id,
        payment_mode=payment_mode,
        is_due_only=is_due_only,
    )


@router.get("/bill-summary/export")
def export_bill_summary(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    doctor_id: Optional[int] = Query(None),
    payment_mode: Optional[str] = Query(None),
    is_due_only: bool = Query(False),
    db: Session = Depends(get_db),
):
    """Download Bill Summary Report as Microsoft Excel (.xlsx)."""
    data = report_service.get_bill_summary_report(
        db=db,
        start_date=start_date,
        end_date=end_date,
        doctor_id=doctor_id,
        payment_mode=payment_mode,
        is_due_only=is_due_only,
    )
    buf = report_service.generate_bill_summary_excel(data)
    filename = f"Bill_Summary_{start_date or 'all'}_to_{end_date or 'present'}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


# ==============================================================================
# 2. BILL DETAILS REPORT (WITH TESTS)
# ==============================================================================

@router.get("/bill-details", response_model=BillDetailsReportOut)
def get_bill_details(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    doctor_id: Optional[int] = Query(None),
    department_id: Optional[int] = Query(None),
    test_class: Optional[str] = Query(None),
    payment_mode: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Retrieve detailed bill report including itemized test breakdown."""
    return report_service.get_bill_details_report(
        db=db,
        start_date=start_date,
        end_date=end_date,
        doctor_id=doctor_id,
        department_id=department_id,
        test_class=test_class,
        payment_mode=payment_mode,
    )


# ==============================================================================
# 3. TEST-WISE VOLUME & REVENUE REPORT
# ==============================================================================

@router.get("/test-wise", response_model=TestWiseReportOut)
def get_test_wise(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    test_id: Optional[int] = Query(None),
    department_id: Optional[int] = Query(None),
    test_class: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Retrieve test-wise frequency, volume, and revenue breakdown."""
    return report_service.get_test_wise_report(
        db=db,
        start_date=start_date,
        end_date=end_date,
        test_id=test_id,
        department_id=department_id,
        test_class=test_class,
    )


@router.get("/test-wise/export")
def export_test_wise(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    test_id: Optional[int] = Query(None),
    department_id: Optional[int] = Query(None),
    test_class: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Download Test-Wise Report as Microsoft Excel (.xlsx)."""
    data = report_service.get_test_wise_report(
        db=db,
        start_date=start_date,
        end_date=end_date,
        test_id=test_id,
        department_id=department_id,
        test_class=test_class,
    )
    buf = report_service.generate_test_wise_excel(data)
    filename = f"Test_Wise_Report_{start_date or 'all'}_to_{end_date or 'present'}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


# ==============================================================================
# 4. DOCTOR-WISE REFERRAL REPORT
# ==============================================================================

@router.get("/doctor-wise", response_model=DoctorWiseReportOut)
def get_doctor_wise(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    doctor_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    """Retrieve doctor referral frequency and revenue analysis."""
    return report_service.get_doctor_wise_report(
        db=db,
        start_date=start_date,
        end_date=end_date,
        doctor_id=doctor_id,
    )


@router.get("/doctor-wise/export")
def export_doctor_wise(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    doctor_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    """Download Doctor Referral Report as Microsoft Excel (.xlsx)."""
    data = report_service.get_doctor_wise_report(
        db=db,
        start_date=start_date,
        end_date=end_date,
        doctor_id=doctor_id,
    )
    buf = report_service.generate_doctor_wise_excel(data)
    filename = f"Doctor_Referral_Report_{start_date or 'all'}_to_{end_date or 'present'}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


# ==============================================================================
# 5. PATIENT-WISE HISTORY REPORT
# ==============================================================================

@router.get("/patient-wise", response_model=PatientWiseHistoryOut)
def get_patient_wise(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    patient_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    """Retrieve longitudinal patient visit history or period summary."""
    return report_service.get_patient_wise_report(
        db=db,
        start_date=start_date,
        end_date=end_date,
        search=search,
        patient_id=patient_id,
    )


# ==============================================================================
# 6. DASHBOARD LIVE STATS
# ==============================================================================

@router.get("/dashboard-stats", response_model=DashboardLiveStatsOut)
def get_dashboard_stats(db: Session = Depends(get_db)):
    """Retrieve real-time live KPI numbers and recent bills for dashboard."""
    return report_service.get_dashboard_live_stats(db=db)
