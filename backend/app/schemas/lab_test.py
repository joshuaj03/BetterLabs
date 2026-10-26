from pydantic import BaseModel, ConfigDict
from typing import List, Optional
from datetime import datetime
from app.schemas.test_parameter import ParameterOut

class LabTestBase(BaseModel):
    test_code: str
    test_name: str
    department_id: int
    test_class: str = "Routine test"
    hide_test_name_in_result: bool = False
    total_amount: float = 0.0

class LabTestCreate(LabTestBase):
    parameter_ids: List[int] = []

class LabTestUpdate(BaseModel):
    test_code: Optional[str] = None
    test_name: Optional[str] = None
    department_id: Optional[int] = None
    test_class: Optional[str] = None
    hide_test_name_in_result: Optional[bool] = None
    total_amount: Optional[float] = None
    parameter_ids: Optional[List[int]] = None

class LabTestOut(LabTestBase):
    id: int
    department_name: Optional[str] = None
    parameters: List[ParameterOut] = []
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
