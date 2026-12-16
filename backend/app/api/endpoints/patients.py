"""Patient API endpoints for BetterLab.

Handles patient demographics lookup, autocomplete searches by name or mobile number,
and demographic profile management.
"""

import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_, desc

from app.db.session import get_db
from app.models.patient import Patient
from app.schemas.patient import PatientOut, PatientCreate, PatientUpdate, format_age_display

logger = logging.getLogger("betterlab.patients")
router = APIRouter()


@router.get("", response_model=List[PatientOut])
def get_patients(
    search: Optional[str] = Query(None, description="Search by name or mobile phone number"),
    limit: int = Query(25, ge=1, le=100),
    db: Session = Depends(get_db),
) -> List[Patient]:
    """Search registered patients by name or phone for instant typeahead autopopulation."""
    query = db.query(Patient)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Patient.name.ilike(term),
                Patient.phone.ilike(term),
            )
        )
    return query.order_by(desc(Patient.updated_at)).limit(limit).all()


@router.get("/{patient_id}", response_model=PatientOut)
def get_patient(patient_id: int, db: Session = Depends(get_db)) -> Patient:
    """Retrieve demographic record for a specific patient."""
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Patient not found.")
    return patient


@router.post("", response_model=PatientOut, status_code=status.HTTP_201_CREATED)
def create_patient(data: PatientCreate, db: Session = Depends(get_db)) -> Patient:
    """Register a new patient record."""
    age_display = format_age_display(data.age_years, data.age_months, data.age_days)
    patient = Patient(
        name=data.name.strip(),
        age_years=data.age_years,
        age_months=data.age_months,
        age_days=data.age_days,
        age_display=age_display,
        gender=data.gender,
        phone=(data.phone or "").strip(),
        address=(data.address or "").strip(),
    )
    db.add(patient)
    db.commit()
    db.refresh(patient)
    return patient
