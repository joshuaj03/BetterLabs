from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import datetime

class ParameterBase(BaseModel):
    parameter: str
    rate: float = 0.0
    unit: Optional[str] = ""
    department_id: int
    ref_range: Optional[str] = ""

class ParameterCreate(ParameterBase):
    pass

class ParameterUpdate(BaseModel):
    parameter: Optional[str] = None
    rate: Optional[float] = None
    unit: Optional[str] = None
    department_id: Optional[int] = None
    ref_range: Optional[str] = None

class ParameterOut(ParameterBase):
    id: int
    department_name: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
