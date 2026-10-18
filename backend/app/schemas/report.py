"""Pydantic schemas for BetterLab Reports and Analytics."""

from datetime import datetime
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, ConfigDict


class BillSummaryItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    bill_no: int
    created_at: datetime
    patient_id: int
    patient_name: str
    age_display: str = ""
    gender: str = ""
    phone: Optional[str] = ""
    doctor_id: int
    doctor_name: str
    sub_total: float
    syringe_amount: float = 0.0
    discount: float = 0.0
    total_amount: float
    paid_amount: float
    due_amount: float
    payment_mode: str
    status: str
    tests_count: int = 0
    test_names_summary: str = ""


class BillSummaryReportOut(BaseModel):
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    total_bills: int = 0
    total_gross: float = 0.0
    total_discount: float = 0.0
    total_syringe: float = 0.0
    total_net: float = 0.0
    total_paid: float = 0.0
    total_due: float = 0.0
    cash_total: float = 0.0
    upi_total: float = 0.0
    card_total: float = 0.0
    due_total: float = 0.0
    items: List[BillSummaryItem] = []


class BillDetailTestItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    test_code: str
    test_name: str
    test_class: str = "Routine test"
    department_name: str = ""
    rate: float = 0.0


class BillDetailItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    bill_no: int
    created_at: datetime
    patient_id: int
    patient_name: str
    age_display: str = ""
    gender: str = ""
    phone: Optional[str] = ""
    doctor_name: str
    payment_mode: str
    sub_total: float
    syringe_amount: float = 0.0
    discount: float = 0.0
    total_amount: float
    paid_amount: float
    due_amount: float
    status: str
    tests: List[BillDetailTestItem] = []


class BillDetailsReportOut(BaseModel):
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    total_bills: int = 0
    total_tests_conducted: int = 0
    total_gross: float = 0.0
    total_discount: float = 0.0
    total_net: float = 0.0
    total_paid: float = 0.0
    total_due: float = 0.0
    items: List[BillDetailItem] = []


class TestWiseItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    test_id: int
    test_code: str
    test_name: str
    department_id: Optional[int] = None
    department_name: str = ""
    test_class: str = "Routine test"
    unit_rate: float = 0.0
    count: int = 0
    total_revenue: float = 0.0
    recent_patients: List[Dict[str, Any]] = []


class TestWiseReportOut(BaseModel):
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    total_tests_count: int = 0
    routine_tests_count: int = 0
    special_tests_count: int = 0
    total_test_revenue: float = 0.0
    routine_revenue: float = 0.0
    special_revenue: float = 0.0
    items: List[TestWiseItem] = []


class DoctorWiseItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    doctor_id: int
    doctor_name: str
    hospital_clinic: Optional[str] = ""
    patient_count: int = 0
    total_billed_amount: float = 0.0
    routine_count: int = 0
    special_count: int = 0
    recent_bills: List[Dict[str, Any]] = []


class DoctorWiseReportOut(BaseModel):
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    total_doctors_count: int = 0
    total_patients_referred: int = 0
    total_referred_revenue: float = 0.0
    items: List[DoctorWiseItem] = []


class PatientWiseSummaryItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    patient_id: int
    patient_name: str
    age_display: str = ""
    gender: str = ""
    phone: Optional[str] = ""
    total_visits: int = 0
    total_tests: int = 0
    total_billed: float = 0.0
    first_visit: Optional[str] = None
    last_visit: Optional[str] = None


class PatientResultObservationItem(BaseModel):
    parameter_name: str
    result_value: str
    unit: Optional[str] = ""
    ref_range: Optional[str] = ""
    is_abnormal: bool = False


class PatientVisitItem(BaseModel):
    bill_id: int
    bill_no: int
    bill_date: datetime
    doctor_name: str
    total_amount: float
    paid_amount: float
    due_amount: float
    payment_mode: str
    tests_summary: str = ""
    has_results: bool = False
    result_status: Optional[str] = None
    technician_name: Optional[str] = None
    abnormal_count: int = 0
    observations: List[PatientResultObservationItem] = []


class PatientWiseHistoryOut(BaseModel):
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    search: Optional[str] = None
    selected_patient: Optional[Dict[str, Any]] = None
    total_visits: int = 0
    total_spent: float = 0.0
    visits: List[PatientVisitItem] = []
    patients_summary: List[PatientWiseSummaryItem] = []


class DashboardLiveStatsOut(BaseModel):
    today_billed: int = 0
    today_collection: float = 0.0
    today_due: float = 0.0
    pending_results: int = 0
    outsourced_tests: int = 0
    recent_bills: List[Dict[str, Any]] = []
