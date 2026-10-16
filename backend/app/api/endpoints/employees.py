"""Employee / Technician API endpoints for BetterLab.

Handles staff profiles, designations, and technician directory management.
"""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.db.session import get_db
from app.models.employee import Employee
from app.schemas.employee import EmployeeCreate, EmployeeUpdate, EmployeeOut

router = APIRouter()


@router.get("", response_model=List[EmployeeOut])
def get_employees(
    search: Optional[str] = Query(None, description="Search by name, phone, or designation"),
    active_only: bool = Query(True, description="Filter to active employees only"),
    db: Session = Depends(get_db),
):
    """Retrieve list of lab employees and technicians."""
    query = db.query(Employee)
    if active_only:
        query = query.filter(Employee.is_active == True)

    if search:
        search_fmt = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Employee.name.ilike(search_fmt),
                Employee.phone.ilike(search_fmt),
                Employee.designation.ilike(search_fmt),
            )
        )

    return query.order_by(Employee.name.asc()).all()


@router.post("", response_model=EmployeeOut, status_code=status.HTTP_201_CREATED)
def create_employee(data: EmployeeCreate, db: Session = Depends(get_db)):
    """Create a new staff / technician profile."""
    employee = Employee(
        name=data.name.strip(),
        designation=data.designation.strip(),
        phone=data.phone.strip() if data.phone else "",
        dob=data.dob.strip() if data.dob else "",
        date_of_joining=data.date_of_joining.strip() if data.date_of_joining else "",
        is_active=data.is_active,
    )
    db.add(employee)
    db.commit()
    db.refresh(employee)
    return employee


@router.put("/{employee_id}", response_model=EmployeeOut)
def update_employee(employee_id: int, data: EmployeeUpdate, db: Session = Depends(get_db)):
    """Update an existing employee profile."""
    employee = db.query(Employee).filter(Employee.id == employee_id).first()
    if not employee:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found.")

    if data.name is not None:
        employee.name = data.name.strip()
    if data.designation is not None:
        employee.designation = data.designation.strip()
    if data.phone is not None:
        employee.phone = data.phone.strip()
    if data.dob is not None:
        employee.dob = data.dob.strip()
    if data.date_of_joining is not None:
        employee.date_of_joining = data.date_of_joining.strip()
    if data.is_active is not None:
        employee.is_active = data.is_active

    db.commit()
    db.refresh(employee)
    return employee


@router.delete("/{employee_id}")
def delete_employee(employee_id: int, db: Session = Depends(get_db)):
    """Delete or deactivate an employee profile."""
    employee = db.query(Employee).filter(Employee.id == employee_id).first()
    if not employee:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found.")

    db.delete(employee)
    db.commit()
    return {"status": "success", "message": f"Employee '{employee.name}' deleted."}
