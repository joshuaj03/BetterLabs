from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.db.session import get_db
from app.models.lab_test import LabTest, LabTestParameterLink
from app.models.test_parameter import LabTestParameter
from app.models.department import Department
from app.schemas.lab_test import LabTestOut, LabTestCreate, LabTestUpdate
from app.schemas.test_parameter import ParameterOut

router = APIRouter()

def format_test_out(test: LabTest) -> dict:
    param_list = []
    for link in test.parameter_links:
        if link.parameter:
            p = link.parameter
            param_list.append(ParameterOut(
                id=p.id,
                parameter=p.parameter,
                rate=p.rate,
                unit=p.unit or "",
                department_id=p.department_id,
                department_name=p.department.name if p.department else "",
                ref_range=p.ref_range or "",
                created_at=p.created_at,
                updated_at=p.updated_at,
            ))
            
    return {
        "id": test.id,
        "test_code": test.test_code,
        "test_name": test.test_name,
        "department_id": test.department_id,
        "department_name": test.department.name if test.department else "",
        "test_class": test.test_class,
        "hide_test_name_in_result": test.hide_test_name_in_result,
        "total_amount": test.total_amount,
        "parameters": param_list,
        "created_at": test.created_at,
        "updated_at": test.updated_at,
    }

@router.get("", response_model=List[LabTestOut])
def get_lab_tests(
    search: Optional[str] = Query(None, description="Search by code or name"),
    department_id: Optional[int] = Query(None, description="Filter by department"),
    test_class: Optional[str] = Query(None, description="Filter by test class ('Routine test' or 'Special test')"),
    db: Session = Depends(get_db)
):
    query = db.query(LabTest)
    if department_id:
        query = query.filter(LabTest.department_id == department_id)
    if test_class:
        query = query.filter(LabTest.test_class == test_class)
    if search:
        search_fmt = f"%{search}%"
        query = query.filter(
            (LabTest.test_code.ilike(search_fmt)) | (LabTest.test_name.ilike(search_fmt))
        )
    
    tests = query.order_by(LabTest.test_name).all()
    return [format_test_out(t) for t in tests]

@router.get("/{test_id}", response_model=LabTestOut)
def get_lab_test(test_id: int, db: Session = Depends(get_db)):
    test = db.query(LabTest).filter(LabTest.id == test_id).first()
    if not test:
        raise HTTPException(status_code=404, detail="Lab test not found")
    return format_test_out(test)

@router.post("", response_model=LabTestOut)
def create_lab_test(data: LabTestCreate, db: Session = Depends(get_db)):
    # Check duplicate code
    existing_code = db.query(LabTest).filter(LabTest.test_code.ilike(data.test_code.strip())).first()
    if existing_code:
        raise HTTPException(status_code=400, detail=f"Test Code '{data.test_code}' already exists")

    # Check department
    dept = db.query(Department).filter(Department.id == data.department_id).first()
    if not dept:
        raise HTTPException(status_code=400, detail="Department does not exist")

    # If total_amount was left 0 or not specified, calculate from parameters sum
    calculated_amount = data.total_amount
    parameters = []
    if data.parameter_ids:
        parameters = db.query(LabTestParameter).filter(LabTestParameter.id.in_(data.parameter_ids)).all()
        if calculated_amount == 0.0 and parameters:
            calculated_amount = sum(p.rate for p in parameters)

    db_test = LabTest(
        test_code=data.test_code.strip().upper(),
        test_name=data.test_name.strip(),
        department_id=data.department_id,
        test_class=data.test_class,
        hide_test_name_in_result=data.hide_test_name_in_result,
        total_amount=calculated_amount,
    )
    db.add(db_test)
    db.flush()

    # Link parameters in order
    for idx, pid in enumerate(data.parameter_ids, start=1):
        link = LabTestParameterLink(
            lab_test_id=db_test.id,
            parameter_id=pid,
            display_order=idx
        )
        db.add(link)

    db.commit()
    db.refresh(db_test)
    return format_test_out(db_test)

@router.put("/{test_id}", response_model=LabTestOut)
def update_lab_test(test_id: int, data: LabTestUpdate, db: Session = Depends(get_db)):
    db_test = db.query(LabTest).filter(LabTest.id == test_id).first()
    if not db_test:
        raise HTTPException(status_code=404, detail="Lab test not found")

    if data.test_code is not None:
        new_code = data.test_code.strip().upper()
        existing = db.query(LabTest).filter(LabTest.test_code.ilike(new_code), LabTest.id != test_id).first()
        if existing:
            raise HTTPException(status_code=400, detail=f"Test Code '{new_code}' already in use by another test")
        db_test.test_code = new_code

    if data.test_name is not None:
        db_test.test_name = data.test_name.strip()
    if data.department_id is not None:
        dept = db.query(Department).filter(Department.id == data.department_id).first()
        if not dept:
            raise HTTPException(status_code=400, detail="Department does not exist")
        db_test.department_id = data.department_id
    if data.test_class is not None:
        db_test.test_class = data.test_class
    if data.hide_test_name_in_result is not None:
        db_test.hide_test_name_in_result = data.hide_test_name_in_result
    if data.total_amount is not None:
        db_test.total_amount = data.total_amount

    # Update parameters if provided
    if data.parameter_ids is not None:
        # Clear existing links
        db.query(LabTestParameterLink).filter(LabTestParameterLink.lab_test_id == test_id).delete()
        # Add new links
        for idx, pid in enumerate(data.parameter_ids, start=1):
            link = LabTestParameterLink(
                lab_test_id=db_test.id,
                parameter_id=pid,
                display_order=idx
            )
            db.add(link)

    db.commit()
    db.refresh(db_test)
    return format_test_out(db_test)

@router.delete("/{test_id}")
def delete_lab_test(test_id: int, db: Session = Depends(get_db)):
    db_test = db.query(LabTest).filter(LabTest.id == test_id).first()
    if not db_test:
        raise HTTPException(status_code=404, detail="Lab test not found")

    db.delete(db_test)
    db.commit()
    return {"message": f"Test '{db_test.test_name}' deleted successfully", "id": test_id}
