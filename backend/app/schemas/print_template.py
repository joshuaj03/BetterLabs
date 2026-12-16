from pydantic import BaseModel, ConfigDict
from typing import Optional, List, Dict, Any
from datetime import datetime

class PrintTemplateElement(BaseModel):
    id: str
    type: str  # 'text', 'dynamic_token', 'table', 'logo', 'line', 'box'
    field_key: Optional[str] = None  # e.g. 'patient_name', 'bill_no'
    static_text: Optional[str] = None
    x_mm: float
    y_mm: float
    width_mm: float
    height_mm: float
    style: Optional[Dict[str, Any]] = None  # fontSize, fontWeight, textDecoration, textAlign, border, etc.
    visibility: Optional[bool] = True

class PrintTableColumn(BaseModel):
    key: str
    title: str
    width_pct: float
    align: Optional[str] = "left"

class PrintTableConfig(BaseModel):
    columns: Optional[List[Dict[str, Any]]] = None
    font_size_pt: Optional[float] = 10.0
    row_height_mm: Optional[float] = 7.0
    border_style: Optional[str] = "grid"  # 'grid', 'horizontal_lines', 'none'
    header_background: Optional[str] = "#f1f5f9"
    show_header: Optional[bool] = True

class PrintTemplateBase(BaseModel):
    template_type: str  # 'bill' or 'result'
    name: str
    description: Optional[str] = None
    is_default: Optional[bool] = False
    paper_size: Optional[str] = "A4"
    width_mm: Optional[float] = 210.0
    height_mm: Optional[float] = 297.0
    orientation: Optional[str] = "portrait"
    margin_top_mm: Optional[float] = 10.0
    margin_bottom_mm: Optional[float] = 10.0
    margin_left_mm: Optional[float] = 10.0
    margin_right_mm: Optional[float] = 10.0
    is_preprinted: Optional[bool] = False
    preprinted_header_height_mm: Optional[float] = 45.0
    preprinted_footer_height_mm: Optional[float] = 20.0
    max_rows_per_page: Optional[int] = 12
    elements: Optional[List[Dict[str, Any]]] = []
    table_config: Optional[Dict[str, Any]] = {}

class PrintTemplateCreate(PrintTemplateBase):
    pass

class PrintTemplateUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    is_default: Optional[bool] = None
    paper_size: Optional[str] = None
    width_mm: Optional[float] = None
    height_mm: Optional[float] = None
    orientation: Optional[str] = None
    margin_top_mm: Optional[float] = None
    margin_bottom_mm: Optional[float] = None
    margin_left_mm: Optional[float] = None
    margin_right_mm: Optional[float] = None
    is_preprinted: Optional[bool] = None
    preprinted_header_height_mm: Optional[float] = None
    preprinted_footer_height_mm: Optional[float] = None
    max_rows_per_page: Optional[int] = None
    elements: Optional[List[Dict[str, Any]]] = None
    table_config: Optional[Dict[str, Any]] = None

class PrintTemplateOut(PrintTemplateBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
