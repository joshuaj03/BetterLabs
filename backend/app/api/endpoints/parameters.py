from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.db.session import get_db
from app.models.test_parameter import LabTestParameter
from app.models.department import Department
from app.schemas.test_parameter import ParameterOut, ParameterCreate, ParameterUpdate

router = APIRouter()

def format_parameter_out(param: LabTestParameter) -> dict:
    return {
        "id": param.id,
        "parameter": param.parameter,
        "rate": param.rate,
        "unit": param.unit or "",
        "department_id": param.department_id,
        "department_name": param.department.name if param.department else "",
        "ref_range": param.ref_range or "",
        "created_at": param.created_at,
        "updated_at": param.updated_at,
    }

@router.get("", response_model=List[ParameterOut])
def get_parameters(
    search: Optional[str] = Query(None, description="Search by parameter name"),
    department_id: Optional[int] = Query(None, description="Filter by department"),
    db: Session = Depends(get_db)
):
    query = db.query(LabTestParameter)
    if department_id:
        query = query.filter(LabTestParameter.department_id == department_id)
    if search:
        query = query.filter(LabTestParameter.parameter.ilike(f"%{search}%"))
    
    params = query.order_by(LabTestParameter.parameter).all()
    return [format_parameter_out(p) for p in params]

@router.get("/{param_id}", response_model=ParameterOut)
def get_parameter(param_id: int, db: Session = Depends(get_db)):
    param = db.query(LabTestParameter).filter(LabTestParameter.id == param_id).first()
    if not param:
        raise HTTPException(status_code=404, detail="Test parameter not found")
    return format_parameter_out(param)

@router.post("", response_model=ParameterOut)
def create_parameter(data: ParameterCreate, db: Session = Depends(get_db)):
    # Verify department exists
    dept = db.query(Department).filter(Department.id == data.department_id).first()
    if not dept:
        raise HTTPException(status_code=400, detail="Department does not exist")

    # Check for duplicate parameter name in same department
    existing = db.query(LabTestParameter).filter(
        LabTestParameter.parameter.ilike(data.parameter),
        LabTestParameter.department_id == data.department_id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Parameter '{data.parameter}' already exists in this department")

    db_param = LabTestParameter(
        parameter=data.parameter.strip(),
        rate=data.rate,
        unit=(data.unit or "").strip(),
        department_id=data.department_id,
        ref_range=(data.ref_range or "").strip(),
    )
    db.add(db_param)
    db.commit()
    db.refresh(db_param)
    return format_parameter_out(db_param)

@router.put("/{param_id}", response_model=ParameterOut)
def update_parameter(param_id: int, data: ParameterUpdate, db: Session = Depends(get_db)):
    db_param = db.query(LabTestParameter).filter(LabTestParameter.id == param_id).first()
    if not db_param:
        raise HTTPException(status_code=404, detail="Test parameter not found")

    if data.department_id is not None:
        dept = db.query(Department).filter(Department.id == data.department_id).first()
        if not dept:
            raise HTTPException(status_code=400, detail="Department does not exist")
        db_param.department_id = data.department_id

    if data.parameter is not None:
        db_param.parameter = data.parameter.strip()
    if data.rate is not None:
        db_param.rate = data.rate
    if data.unit is not None:
        db_param.unit = data.unit.strip()
    if data.ref_range is not None:
        db_param.ref_range = data.ref_range.strip()

    db.commit()
    db.refresh(db_param)
    return format_parameter_out(db_param)

@router.delete("/{param_id}")
def delete_parameter(param_id: int, db: Session = Depends(get_db)):
    db_param = db.query(LabTestParameter).filter(LabTestParameter.id == param_id).first()
    if not db_param:
        raise HTTPException(status_code=404, detail="Test parameter not found")
    
    db.delete(db_param)
    db.commit()
    return {"message": f"Parameter '{db_param.parameter}' deleted successfully", "id": param_id}
