"""Doctor API endpoints for BetterLab.

Handles CRUD operations for referring practitioners and clinics, including
fast autocomplete lookup for billing and search filtering.
"""

import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.db.session import get_db
from app.models.doctor import Doctor
from app.schemas.doctor import DoctorOut, DoctorCreate, DoctorUpdate

logger = logging.getLogger("betterlab.doctors")

router = APIRouter()


def ensure_default_self_doctor(db: Session) -> None:
    """Ensure the default 'SELF' doctor exists in the database.
    
    Used when patients walk in directly without a doctor prescription.
    """
    try:
        self_doc = db.query(Doctor).filter(Doctor.name.ilike("SELF")).first()
        if not self_doc:
            logger.info("Default 'SELF' doctor not found. Initializing...")
            self_doc = Doctor(
                name="SELF",
                department="General",
                hospital="Direct Patient Walk-in",
                phone="",
                is_active=True,
            )
            db.add(self_doc)
            db.commit()
            logger.info("Default 'SELF' doctor created successfully.")
    except Exception as exc:
        logger.error(f"Failed to verify default 'SELF' doctor: {exc}")
        db.rollback()


@router.get("", response_model=List[DoctorOut])
def get_doctors(
    search: Optional[str] = Query(None, description="Search by doctor name, hospital, or department"),
    active_only: bool = Query(True, description="Filter only active practitioners"),
    db: Session = Depends(get_db),
) -> List[Doctor]:
    """Retrieve a list of doctors with optional search query and active status filter."""
    try:
        # Guarantee SELF doctor exists
        ensure_default_self_doctor(db)

        query = db.query(Doctor)
        if active_only:
            query = query.filter(Doctor.is_active == True)

        if search:
            search_fmt = f"%{search.strip()}%"
            query = query.filter(
                (Doctor.name.ilike(search_fmt))
                | (Doctor.hospital.ilike(search_fmt))
                | (Doctor.department.ilike(search_fmt))
            )

        # Place SELF at top, followed by alphabetical order
        doctors = query.all()
        # Sort so SELF comes first, then alphabetically
        return sorted(doctors, key=lambda d: (0 if d.name.upper() == "SELF" else 1, d.name.upper()))

    except SQLAlchemyError as exc:
        logger.error(f"Database error while querying doctors: {exc}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An error occurred while fetching the doctors list.",
        )


@router.get("/{doctor_id}", response_model=DoctorOut)
def get_doctor(doctor_id: int, db: Session = Depends(get_db)) -> Doctor:
    """Retrieve details of a specific doctor by primary key ID."""
    try:
        doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
        if not doctor:
            logger.warning(f"Doctor lookup failed: ID {doctor_id} not found.")
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Doctor with ID {doctor_id} not found.",
            )
        return doctor
    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        logger.error(f"Database error while fetching doctor {doctor_id}: {exc}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An error occurred while fetching doctor details.",
        )


@router.post("", response_model=DoctorOut, status_code=status.HTTP_201_CREATED)
def create_doctor(data: DoctorCreate, db: Session = Depends(get_db)) -> Doctor:
    """Register a new referring doctor or clinic."""
    cleaned_name = data.name.strip()
    if not cleaned_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Doctor name cannot be empty.",
        )

    try:
        # Check for duplicate doctor with same name and hospital
        existing = db.query(Doctor).filter(
            Doctor.name.ilike(cleaned_name),
            Doctor.hospital.ilike((data.hospital or "").strip()),
        ).first()

        if existing:
            logger.warning(f"Duplicate doctor creation attempt: '{cleaned_name}' at '{data.hospital}'")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Doctor '{cleaned_name}' already exists for hospital '{data.hospital or 'General'}'.",
            )

        new_doc = Doctor(
            name=cleaned_name,
            department=(data.department or "").strip(),
            hospital=(data.hospital or "").strip(),
            phone=(data.phone or "").strip(),
            is_active=data.is_active,
        )
        db.add(new_doc)
        db.commit()
        db.refresh(new_doc)
        logger.info(f"Doctor created: ID={new_doc.id}, Name='{new_doc.name}'")
        return new_doc

    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        logger.error(f"Database error creating doctor '{cleaned_name}': {exc}")
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to register doctor in database.",
        )


@router.put("/{doctor_id}", response_model=DoctorOut)
def update_doctor(doctor_id: int, data: DoctorUpdate, db: Session = Depends(get_db)) -> Doctor:
    """Update details of an existing doctor."""
    try:
        doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
        if not doctor:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Doctor with ID {doctor_id} not found.",
            )

        if data.name is not None:
            cleaned_name = data.name.strip()
            if not cleaned_name:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Doctor name cannot be empty.",
                )
            # Check duplicate name with other doctors
            existing = db.query(Doctor).filter(
                Doctor.name.ilike(cleaned_name),
                Doctor.id != doctor_id,
            ).first()
            if existing and existing.hospital.lower() == (data.hospital or doctor.hospital).lower():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Another doctor with name '{cleaned_name}' already exists.",
                )
            doctor.name = cleaned_name

        if data.department is not None:
            doctor.department = data.department.strip()
        if data.hospital is not None:
            doctor.hospital = data.hospital.strip()
        if data.phone is not None:
            doctor.phone = data.phone.strip()
        if data.is_active is not None:
            doctor.is_active = data.is_active

        db.commit()
        db.refresh(doctor)
        logger.info(f"Doctor updated: ID={doctor.id}, Name='{doctor.name}'")
        return doctor

    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        logger.error(f"Database error updating doctor {doctor_id}: {exc}")
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update doctor details.",
        )


@router.delete("/{doctor_id}")
def delete_doctor(doctor_id: int, db: Session = Depends(get_db)) -> dict:
    """Delete a doctor record."""
    try:
        doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
        if not doctor:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Doctor with ID {doctor_id} not found.",
            )

        # Prevent accidental deletion of default SELF doctor
        if doctor.name.strip().upper() == "SELF":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The default 'SELF' doctor record cannot be deleted.",
            )

        doc_name = doctor.name
        db.delete(doctor)
        db.commit()
        logger.info(f"Doctor deleted: ID={doctor_id}, Name='{doc_name}'")
        return {"status": "success", "message": f"Doctor '{doc_name}' deleted successfully."}

    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        logger.error(f"Database error deleting doctor {doctor_id}: {exc}")
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete doctor record.",
        )
