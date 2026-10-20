from sqlalchemy import Column, Integer, String, Float, Boolean, JSON, DateTime
from sqlalchemy.sql import func
from app.db.session import Base

class PrintTemplate(Base):
    """
    Diagnostic Print Template Model.
    Supports full visual customization of printed bills and diagnostic result reports,
    including custom paper sizes (A4, A5, Custom mm), element coordinates,
    typography styles (bold, underline, borders), pre-printed stationery margins,
    and table row pagination.
    """
    __tablename__ = "print_templates"

    id = Column(Integer, primary_key=True, index=True)
    template_type = Column(String(50), nullable=False, index=True)  # 'bill' or 'result'
    name = Column(String(150), nullable=False)
    description = Column(String(255), nullable=True)
    is_default = Column(Boolean, default=False, nullable=False)

    # Paper & Geometry
    paper_size = Column(String(50), default="A4", nullable=False)  # 'A4', 'A5', 'Letter', 'Custom'
    width_mm = Column(Float, default=210.0, nullable=False)
    height_mm = Column(Float, default=297.0, nullable=False)
    orientation = Column(String(20), default="portrait", nullable=False)  # 'portrait' or 'landscape'

    # Margins (in mm)
    margin_top_mm = Column(Float, default=10.0, nullable=False)
    margin_bottom_mm = Column(Float, default=10.0, nullable=False)
    margin_left_mm = Column(Float, default=10.0, nullable=False)
    margin_right_mm = Column(Float, default=10.0, nullable=False)

    # Stationery & Continuation Pagination
    is_preprinted = Column(Boolean, default=False, nullable=False)  # True = leaves top/bottom stationery blank
    preprinted_header_height_mm = Column(Float, default=45.0, nullable=False)  # mm to leave blank on top
    preprinted_footer_height_mm = Column(Float, default=20.0, nullable=False)  # mm to leave blank on bottom
    max_rows_per_page = Column(Integer, default=12, nullable=False)  # Beyond this, splits to continuation page

    # Canvas Elements & Table Configurations (JSON)
    # elements: List of { id, type, field_key, static_text, x_mm, y_mm, width_mm, height_mm, style: { fontSize, bold, italic, underline, align, border, borderColor, borderWidth }, visibility }
    elements = Column(JSON, default=list, nullable=False)

    # table_config: { columns: [{ key, title, width_pct, align }], font_size_pt: 10, row_height_mm: 7, border_style: 'grid' | 'lines' | 'none' }
    table_config = Column(JSON, default=dict, nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
