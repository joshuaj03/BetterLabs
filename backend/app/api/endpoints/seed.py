from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.models.department import Department
from app.models.test_parameter import LabTestParameter
from app.models.lab_test import LabTest, LabTestParameterLink

router = APIRouter()

STANDARD_DEPARTMENTS = [
    {"name": "Biochemistry", "description": "Clinical Biochemistry & Metabolic Profiles"},
    {"name": "Hematology", "description": "Complete Blood Counts & Coagulation Studies"},
    {"name": "Clinical Pathology", "description": "Urine Routine & Body Fluids Examination"},
    {"name": "Microbiology", "description": "Cultures, Staining & Antibiotic Sensitivity"},
    {"name": "Serology & Immunology", "description": "Antigen/Antibody Tests & Infectious Markers"},
    {"name": "Hormones & Endocrinology", "description": "Thyroid, Fertility & Special Hormone Assays"},
]

SAMPLE_PARAMETERS = [
    # Biochemistry
    {"parameter": "FBS (Fasting Blood Sugar)", "rate": 50.0, "unit": "mg/dl", "dept": "Biochemistry", "ref_range": "70 - 110 mg/dl"},
    {"parameter": "PPBS (Post Prandial Blood Sugar)", "rate": 50.0, "unit": "mg/dl", "dept": "Biochemistry", "ref_range": "< 140 mg/dl"},
    {"parameter": "RBS (Random Blood Sugar)", "rate": 50.0, "unit": "mg/dl", "dept": "Biochemistry", "ref_range": "70 - 140 mg/dl"},
    {"parameter": "Blood Urea", "rate": 90.0, "unit": "mg/dl", "dept": "Biochemistry", "ref_range": "15 - 45 mg/dl"},
    {"parameter": "Serum Creatinine", "rate": 90.0, "unit": "mg/dl", "dept": "Biochemistry", "ref_range": "0.6 - 1.2 mg/dl"},
    {"parameter": "Serum Uric Acid", "rate": 110.0, "unit": "mg/dl", "dept": "Biochemistry", "ref_range": "3.5 - 7.2 mg/dl"},
    {"parameter": "Total Cholesterol", "rate": 120.0, "unit": "mg/dl", "dept": "Biochemistry", "ref_range": "< 200 mg/dl"},
    {"parameter": "Triglycerides", "rate": 150.0, "unit": "mg/dl", "dept": "Biochemistry", "ref_range": "< 150 mg/dl"},
    {"parameter": "HDL Cholesterol", "rate": 120.0, "unit": "mg/dl", "dept": "Biochemistry", "ref_range": "> 40 mg/dl"},
    {"parameter": "LDL Cholesterol", "rate": 120.0, "unit": "mg/dl", "dept": "Biochemistry", "ref_range": "< 100 mg/dl"},
    {"parameter": "SGOT / AST", "rate": 110.0, "unit": "U/L", "dept": "Biochemistry", "ref_range": "Upto 40 U/L"},
    {"parameter": "SGPT / ALT", "rate": 110.0, "unit": "U/L", "dept": "Biochemistry", "ref_range": "Upto 40 U/L"},
    {"parameter": "Serum Bilirubin Total", "rate": 90.0, "unit": "mg/dl", "dept": "Biochemistry", "ref_range": "0.2 - 1.2 mg/dl"},
    {"parameter": "Serum Bilirubin Direct", "rate": 90.0, "unit": "mg/dl", "dept": "Biochemistry", "ref_range": "0.0 - 0.3 mg/dl"},
    {"parameter": "Sodium (Na+)", "rate": 100.0, "unit": "mmol/L", "dept": "Biochemistry", "ref_range": "135 - 145 mmol/L"},
    {"parameter": "Potassium (K+)", "rate": 100.0, "unit": "mmol/L", "dept": "Biochemistry", "ref_range": "3.5 - 5.1 mmol/L"},
    {"parameter": "Chloride (Cl-)", "rate": 100.0, "unit": "mmol/L", "dept": "Biochemistry", "ref_range": "98 - 107 mmol/L"},
    # Hematology
    {"parameter": "Hemoglobin (Hb)", "rate": 70.0, "unit": "g/dl", "dept": "Hematology", "ref_range": "Male: 13-17, Female: 12-15"},
    {"parameter": "Total WBC Count (TC)", "rate": 70.0, "unit": "/cumm", "dept": "Hematology", "ref_range": "4000 - 11000 /cumm"},
    {"parameter": "Platelet Count", "rate": 90.0, "unit": "lakhs/cumm", "dept": "Hematology", "ref_range": "1.5 - 4.5 lakhs/cumm"},
    {"parameter": "E.S.R (Westergren)", "rate": 60.0, "unit": "mm/1st hr", "dept": "Hematology", "ref_range": "0 - 20 mm/1st hr"},
    # Clinical Pathology
    {"parameter": "Urine Albumin", "rate": 40.0, "unit": "", "dept": "Clinical Pathology", "ref_range": "Nil"},
    {"parameter": "Urine Sugar", "rate": 40.0, "unit": "", "dept": "Clinical Pathology", "ref_range": "Nil"},
    {"parameter": "Urine Pus Cells", "rate": 40.0, "unit": "/HPF", "dept": "Clinical Pathology", "ref_range": "0 - 4 /HPF"},
    # Hormones / Thyroid
    {"parameter": "Total Triiodothyronine (T3)", "rate": 150.0, "unit": "ng/dL", "dept": "Biochemistry", "ref_range": "0.8 - 2.0 ng/dL"},
    {"parameter": "Total Thyroxine (T4)", "rate": 150.0, "unit": "µg/dL", "dept": "Biochemistry", "ref_range": "5.1 - 14.1 µg/dL"},
    {"parameter": "Thyroid Stimulating Hormone (TSH)", "rate": 150.0, "unit": "µIU/mL", "dept": "Biochemistry", "ref_range": "0.27 - 4.2 µIU/mL"},
]

def run_seed(db: Session):
    # 1. Seed departments
    dept_map = {}
    for d in STANDARD_DEPARTMENTS:
        existing = db.query(Department).filter(Department.name == d["name"]).first()
        if not existing:
            existing = Department(name=d["name"], description=d["description"])
            db.add(existing)
            db.flush()
        dept_map[d["name"]] = existing.id

    # 2. Seed parameters
    param_map = {}
    for p in SAMPLE_PARAMETERS:
        dept_id = dept_map.get(p["dept"])
        if not dept_id:
            continue
        existing = db.query(LabTestParameter).filter(
            LabTestParameter.parameter == p["parameter"],
            LabTestParameter.department_id == dept_id
        ).first()
        if not existing:
            existing = LabTestParameter(
                parameter=p["parameter"],
                rate=p["rate"],
                unit=p["unit"],
                department_id=dept_id,
                ref_range=p["ref_range"]
            )
            db.add(existing)
            db.flush()
        param_map[p["parameter"]] = existing

    # 3. Seed sample Lab Tests (single and multi-parameter panels)
    sample_tests = [
        {
            "code": "FBS",
            "name": "Fasting Blood Sugar",
            "dept": "Biochemistry",
            "class": "Routine test",
            "hide": False,
            "params": ["FBS (Fasting Blood Sugar)"],
            "amount": 50.0
        },
        {
            "code": "SUG",
            "name": "Blood Sugar (FBS + PPBS)",
            "dept": "Biochemistry",
            "class": "Routine test",
            "hide": False,
            "params": ["FBS (Fasting Blood Sugar)", "PPBS (Post Prandial Blood Sugar)"],
            "amount": 100.0
        },
        {
            "code": "LIPID",
            "name": "Lipid Profile",
            "dept": "Biochemistry",
            "class": "Routine test",
            "hide": False,
            "params": ["Total Cholesterol", "Triglycerides", "HDL Cholesterol", "LDL Cholesterol"],
            "amount": 450.0
        },
        {
            "code": "ELEC",
            "name": "Serum Electrolytes",
            "dept": "Biochemistry",
            "class": "Routine test",
            "hide": False,
            "params": ["Sodium (Na+)", "Potassium (K+)", "Chloride (Cl-)"],
            "amount": 300.0
        },
        {
            "code": "HB",
            "name": "Hemoglobin",
            "dept": "Hematology",
            "class": "Routine test",
            "hide": False,
            "params": ["Hemoglobin (Hb)"],
            "amount": 70.0
        },
        {
            "code": "CBC",
            "name": "Complete Blood Count",
            "dept": "Hematology",
            "class": "Routine test",
            "hide": False,
            "params": ["Hemoglobin (Hb)", "Total WBC Count (TC)", "Platelet Count", "E.S.R (Westergren)"],
            "amount": 250.0
        },
        {
            "code": "URINE",
            "name": "Urine Routine",
            "dept": "Clinical Pathology",
            "class": "Routine test",
            "hide": False,
            "params": ["Urine Albumin", "Urine Sugar", "Urine Pus Cells"],
            "amount": 100.0
        },
        {
            "code": "THYROID",
            "name": "Thyroid Profile (T3, T4, TSH)",
            "dept": "Biochemistry",
            "class": "Special test",
            "hide": False,
            "params": [
                "Total Triiodothyronine (T3)",
                "Total Thyroxine (T4)",
                "Thyroid Stimulating Hormone (TSH)",
            ],
            "amount": 450.0
        }
    ]

    for t in sample_tests:
        dept_id = dept_map.get(t["dept"])
        test_obj = db.query(LabTest).filter(LabTest.test_code == t["code"]).first()
        if not test_obj and dept_id:
            test_obj = LabTest(
                test_code=t["code"],
                test_name=t["name"],
                department_id=dept_id,
                test_class=t["class"],
                hide_test_name_in_result=t["hide"],
                total_amount=t["amount"]
            )
            db.add(test_obj)
            db.flush()
            
        if test_obj:
            existing_param_ids = {l.parameter_id for l in test_obj.parameter_links}
            for idx, pname in enumerate(t["params"], start=1):
                p_item = param_map.get(pname)
                if p_item and p_item.id not in existing_param_ids:
                    link = LabTestParameterLink(
                        lab_test_id=test_obj.id,
                        parameter_id=p_item.id,
                        display_order=idx
                    )
                    db.add(link)

    # 4. Seed sample doctors (including required default SELF)
    from app.models.doctor import Doctor
    sample_doctors = [
        {"name": "SELF", "department": "General", "hospital": "Direct Walk-in"},
        {"name": "DR. RADHAKRISHNAN", "department": "General Medicine", "hospital": "Government Taluk Hospital"},
        {"name": "DR. KRISHNA KUMAR", "department": "Cardiology", "hospital": "Paravur Heart & Medical Center"},
        {"name": "DR. RAJESH M.", "department": "Pediatrics", "hospital": "Mother & Child Clinic"},
        {"name": "DR. SREEJITH K.", "department": "Orthopedics", "hospital": "Lakshmi Hospital"},
    ]

    for doc in sample_doctors:
        existing_doc = db.query(Doctor).filter(Doctor.name.ilike(doc["name"])).first()
        if not existing_doc:
            db.add(Doctor(
                name=doc["name"],
                department=doc["department"],
                hospital=doc["hospital"],
                is_active=True,
            ))

    # 5. Seed default lab technicians / employees
    from app.models.employee import Employee
    sample_staff = [
        {"name": "Sunitha", "designation": "Lab Technician", "phone": "9447209405", "dob": "1990-05-12"},
        {"name": "Anju", "designation": "Lab Technician", "phone": "9447112233", "dob": "1994-08-20"},
    ]
    for staff in sample_staff:
        existing_staff = db.query(Employee).filter(Employee.name.ilike(staff["name"])).first()
        if not existing_staff:
            db.add(Employee(
                name=staff["name"],
                designation=staff["designation"],
                phone=staff["phone"],
                dob=staff["dob"],
                is_active=True,
            ))

    db.commit()


@router.post("/run")
def trigger_seed(db: Session = Depends(get_db)):
    run_seed(db)
    return {"status": "success", "message": "Standard clinical departments, parameters, and tests seeded."}
