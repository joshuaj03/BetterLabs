from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.db.session import get_db
from app.models.department import Department
from app.schemas.department import DepartmentOut, DepartmentCreate

router = APIRouter()

@router.get("", response_model=List[DepartmentOut])
def get_departments(db: Session = Depends(get_db)):
    return db.query(Department).order_by(Department.name).all()

@router.post("", response_model=DepartmentOut)
def create_department(dept: DepartmentCreate, db: Session = Depends(get_db)):
    existing = db.query(Department).filter(Department.name.ilike(dept.name)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Department already exists")
    db_dept = Department(name=dept.name, description=dept.description)
    db.add(db_dept)
    db.commit()
    db.refresh(db_dept)
    return db_dept
