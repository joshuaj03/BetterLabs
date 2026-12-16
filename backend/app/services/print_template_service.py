from typing import List, Optional, Dict, Any
from sqlalchemy.orm import Session
from app.models.print_template import PrintTemplate
from app.schemas.print_template import PrintTemplateCreate, PrintTemplateUpdate

def get_factory_templates() -> List[Dict[str, Any]]:
    """Return verified clinical factory templates matching TDC Medical Laboratory standards."""
    return [
        # 1. TDC Pre-printed Bill Slip (Stationery Mode)
        {
            "template_type": "bill",
            "name": "TDC Pre-printed Bill Slip",
            "description": "Standard diagnostic billing slip designed for TDC pre-printed blue stationery (A5 Landscape).",
            "is_default": True,
            "paper_size": "A5",
            "width_mm": 210.0,
            "height_mm": 148.0,
            "orientation": "landscape",
            "margin_top_mm": 5.0,
            "margin_bottom_mm": 5.0,
            "margin_left_mm": 8.0,
            "margin_right_mm": 8.0,
            "is_preprinted": True,
            "preprinted_header_height_mm": 30.0,
            "preprinted_footer_height_mm": 22.0,
            "max_rows_per_page": 8,
            "elements": [
                {
                    "id": "bill_no_val",
                    "type": "dynamic_token",
                    "field_key": "bill_no",
                    "label": "Bill #",
                    "x_mm": 158.0,
                    "y_mm": 33.0,
                    "width_mm": 40.0,
                    "height_mm": 6.0,
                    "style": {"fontSize": 10, "fontWeight": "bold", "textAlign": "left", "color": "#000000"},
                    "visibility": True,
                },
                {
                    "id": "bill_date_val",
                    "type": "dynamic_token",
                    "field_key": "date",
                    "label": "Date",
                    "x_mm": 158.0,
                    "y_mm": 39.0,
                    "width_mm": 45.0,
                    "height_mm": 6.0,
                    "style": {"fontSize": 8.5, "fontWeight": "normal", "textAlign": "left", "color": "#000000"},
                    "visibility": True,
                },
                {
                    "id": "patient_name_val",
                    "type": "dynamic_token",
                    "field_key": "patient_name",
                    "label": "Patient",
                    "x_mm": 32.0,
                    "y_mm": 35.0,
                    "width_mm": 80.0,
                    "height_mm": 6.0,
                    "style": {"fontSize": 10, "fontWeight": "bold", "textAlign": "left", "color": "#000000"},
                    "visibility": True,
                },
                {
                    "id": "doctor_name_val",
                    "type": "dynamic_token",
                    "field_key": "doctor_name",
                    "label": "Doctor",
                    "x_mm": 32.0,
                    "y_mm": 41.0,
                    "width_mm": 80.0,
                    "height_mm": 6.0,
                    "style": {"fontSize": 9.5, "fontWeight": "normal", "textAlign": "left", "color": "#000000"},
                    "visibility": True,
                },
                {
                    "id": "age_gender_val",
                    "type": "dynamic_token",
                    "field_key": "age_gender",
                    "label": "Age / Gender",
                    "x_mm": 158.0,
                    "y_mm": 45.0,
                    "width_mm": 42.0,
                    "height_mm": 6.0,
                    "style": {"fontSize": 9, "fontWeight": "normal", "textAlign": "left", "color": "#000000"},
                    "visibility": True,
                },
                {
                    "id": "table_block",
                    "type": "table",
                    "x_mm": 8.0,
                    "y_mm": 56.0,
                    "width_mm": 194.0,
                    "height_mm": 55.0,
                    "style": {"fontSize": 9.5, "rowHeight": 6.5},
                    "visibility": True,
                },
                {
                    "id": "received_amt_val",
                    "type": "dynamic_token",
                    "field_key": "paid_amount",
                    "label": "Received Amount",
                    "x_mm": 48.0,
                    "y_mm": 118.0,
                    "width_mm": 30.0,
                    "height_mm": 6.0,
                    "style": {"fontSize": 10, "fontWeight": "bold", "textAlign": "left", "color": "#000000"},
                    "visibility": True,
                },
                {
                    "id": "balance_amt_val",
                    "type": "dynamic_token",
                    "field_key": "due_amount",
                    "label": "Balance Amount",
                    "x_mm": 108.0,
                    "y_mm": 118.0,
                    "width_mm": 30.0,
                    "height_mm": 6.0,
                    "style": {"fontSize": 10, "fontWeight": "bold", "textAlign": "left", "color": "#000000"},
                    "visibility": True,
                },
                {
                    "id": "net_amt_val",
                    "type": "dynamic_token",
                    "field_key": "total_amount",
                    "label": "Net Amount",
                    "x_mm": 174.0,
                    "y_mm": 118.0,
                    "width_mm": 26.0,
                    "height_mm": 6.0,
                    "style": {"fontSize": 10.5, "fontWeight": "bold", "textAlign": "right", "color": "#000000"},
                    "visibility": True,
                },
            ],
            "table_config": {
                "columns": [
                    {"key": "sr_no", "title": "Sl #", "width_pct": 10.0, "align": "left"},
                    {"key": "test_name", "title": "Description", "width_pct": 68.0, "align": "left"},
                    {"key": "amount", "title": "Amount", "width_pct": 22.0, "align": "right"},
                ],
                "font_size_pt": 9.5,
                "row_height_mm": 6.5,
                "border_style": "none",
                "show_header": False,
            },
        },
        # 2. TDC Pre-printed Result Letterhead (Stationery Mode)
        {
            "template_type": "result",
            "name": "TDC Pre-printed Result Letterhead",
            "description": "A4 Clinical Diagnostic Test Report formatted for TDC pre-printed letterhead and footer.",
            "is_default": True,
            "paper_size": "A4",
            "width_mm": 210.0,
            "height_mm": 297.0,
            "orientation": "portrait",
            "margin_top_mm": 8.0,
            "margin_bottom_mm": 8.0,
            "margin_left_mm": 10.0,
            "margin_right_mm": 10.0,
            "is_preprinted": True,
            "preprinted_header_height_mm": 42.0,
            "preprinted_footer_height_mm": 20.0,
            "max_rows_per_page": 16,
            "elements": [
                {
                    "id": "report_title",
                    "type": "text",
                    "static_text": "LABORATORY TEST REPORT",
                    "x_mm": 10.0,
                    "y_mm": 45.0,
                    "width_mm": 190.0,
                    "height_mm": 7.0,
                    "style": {"fontSize": 11, "fontWeight": "bold", "textAlign": "center", "textDecoration": "none"},
                    "visibility": True,
                },
                # Demographics Block
                {
                    "id": "demographics_box",
                    "type": "box",
                    "x_mm": 10.0,
                    "y_mm": 52.0,
                    "width_mm": 190.0,
                    "height_mm": 22.0,
                    "style": {"borderTop": "1px solid #cbd5e1", "borderBottom": "1px solid #cbd5e1"},
                    "visibility": True,
                },
                {
                    "id": "p_name",
                    "type": "dynamic_token",
                    "field_key": "patient_name",
                    "label": "Patient :",
                    "x_mm": 12.0,
                    "y_mm": 54.0,
                    "width_mm": 68.0,
                    "height_mm": 5.0,
                    "style": {"fontSize": 9.5, "fontWeight": "bold"},
                    "visibility": True,
                },
                {
                    "id": "p_age_gender",
                    "type": "dynamic_token",
                    "field_key": "age_gender",
                    "label": "Age/Sex :",
                    "x_mm": 82.0,
                    "y_mm": 54.0,
                    "width_mm": 45.0,
                    "height_mm": 5.0,
                    "style": {"fontSize": 9.5},
                    "visibility": True,
                },
                {
                    "id": "p_rec_time",
                    "type": "dynamic_token",
                    "field_key": "received_time",
                    "label": "Recieved :",
                    "x_mm": 130.0,
                    "y_mm": 54.0,
                    "width_mm": 68.0,
                    "height_mm": 5.0,
                    "style": {"fontSize": 8.5},
                    "visibility": True,
                },
                {
                    "id": "p_doctor",
                    "type": "dynamic_token",
                    "field_key": "doctor_name",
                    "label": "Doctor :",
                    "x_mm": 12.0,
                    "y_mm": 60.0,
                    "width_mm": 68.0,
                    "height_mm": 5.0,
                    "style": {"fontSize": 9.5},
                    "visibility": True,
                },
                {
                    "id": "p_reg_no",
                    "type": "dynamic_token",
                    "field_key": "reg_no",
                    "label": "Registration No :",
                    "x_mm": 82.0,
                    "y_mm": 60.0,
                    "width_mm": 48.0,
                    "height_mm": 5.0,
                    "style": {"fontSize": 8.5},
                    "visibility": True,
                },
                {
                    "id": "p_rep_time",
                    "type": "dynamic_token",
                    "field_key": "report_time",
                    "label": "Report :",
                    "x_mm": 130.0,
                    "y_mm": 60.0,
                    "width_mm": 68.0,
                    "height_mm": 5.0,
                    "style": {"fontSize": 8.5},
                    "visibility": True,
                },
                {
                    "id": "p_bill_no",
                    "type": "dynamic_token",
                    "field_key": "bill_no",
                    "label": "Bill No :",
                    "x_mm": 12.0,
                    "y_mm": 66.0,
                    "width_mm": 68.0,
                    "height_mm": 5.0,
                    "style": {"fontSize": 9.5, "fontWeight": "bold"},
                    "visibility": True,
                },
                # Department Header
                {
                    "id": "dept_header",
                    "type": "dynamic_token",
                    "field_key": "department_name",
                    "label": "Department :",
                    "x_mm": 10.0,
                    "y_mm": 77.0,
                    "width_mm": 190.0,
                    "height_mm": 6.0,
                    "style": {"fontSize": 10, "fontWeight": "bold", "textAlign": "center"},
                    "visibility": True,
                },
                # Dynamic Results Table Block
                {
                    "id": "results_table_block",
                    "type": "table",
                    "x_mm": 10.0,
                    "y_mm": 84.0,
                    "width_mm": 190.0,
                    "height_mm": 160.0,
                    "style": {"fontSize": 10.0, "rowHeight": 7.0},
                    "visibility": True,
                },
                # Technician Signature Line
                {
                    "id": "tech_sign_block",
                    "type": "text",
                    "static_text": "Technician",
                    "x_mm": 150.0,
                    "y_mm": 260.0,
                    "width_mm": 40.0,
                    "height_mm": 8.0,
                    "style": {"fontSize": 9.5, "textAlign": "center", "borderTop": "1px solid #000000"},
                    "visibility": True,
                },
            ],
            "table_config": {
                "columns": [
                    {"key": "test_name", "title": "Name of Test", "width_pct": 45.0, "align": "left"},
                    {"key": "result_value", "title": "Result", "width_pct": 25.0, "align": "left"},
                    {"key": "ref_range", "title": "Normal Value", "width_pct": 30.0, "align": "left"},
                ],
                "font_size_pt": 10.0,
                "row_height_mm": 7.0,
                "border_style": "horizontal_lines",
                "show_header": True,
                "header_background": "#f8fafc",
            },
        },
        # 3. TDC Plain Paper A4 Result (Full Software Header & Branding)
        {
            "template_type": "result",
            "name": "TDC Plain Paper A4 Result",
            "description": "Full diagnostic report on plain white A4 paper with software-generated lab logo, header, and footer.",
            "is_default": False,
            "paper_size": "A4",
            "width_mm": 210.0,
            "height_mm": 297.0,
            "orientation": "portrait",
            "margin_top_mm": 10.0,
            "margin_bottom_mm": 10.0,
            "margin_left_mm": 12.0,
            "margin_right_mm": 12.0,
            "is_preprinted": False,
            "preprinted_header_height_mm": 0.0,
            "preprinted_footer_height_mm": 0.0,
            "max_rows_per_page": 14,
            "elements": [
                {
                    "id": "lab_brand_header",
                    "type": "text",
                    "static_text": "TDC MEDICAL LABORATORY",
                    "x_mm": 12.0,
                    "y_mm": 12.0,
                    "width_mm": 186.0,
                    "height_mm": 8.0,
                    "style": {"fontSize": 15, "fontWeight": "bold", "textAlign": "center", "color": "#0284c7"},
                    "visibility": True,
                },
                {
                    "id": "lab_address_line",
                    "type": "text",
                    "static_text": "Near Thoniyakavu Temple, Krishna Building, N. Paravur - 683513 | Ph: 0484-2449405, 9447209405",
                    "x_mm": 12.0,
                    "y_mm": 20.0,
                    "width_mm": 186.0,
                    "height_mm": 5.0,
                    "style": {"fontSize": 8.5, "textAlign": "center", "color": "#475569"},
                    "visibility": True,
                },
                {
                    "id": "top_divider",
                    "type": "line",
                    "x_mm": 12.0,
                    "y_mm": 26.0,
                    "width_mm": 186.0,
                    "height_mm": 1.0,
                    "style": {"borderTop": "2px solid #0284c7"},
                    "visibility": True,
                },
                {
                    "id": "report_title_plain",
                    "type": "text",
                    "static_text": "LABORATORY INVESTIGATION REPORT",
                    "x_mm": 12.0,
                    "y_mm": 30.0,
                    "width_mm": 186.0,
                    "height_mm": 6.0,
                    "style": {"fontSize": 11, "fontWeight": "bold", "textAlign": "center"},
                    "visibility": True,
                },
                {
                    "id": "table_block_plain",
                    "type": "table",
                    "x_mm": 12.0,
                    "y_mm": 65.0,
                    "width_mm": 186.0,
                    "height_mm": 175.0,
                    "style": {"fontSize": 10.0, "rowHeight": 7.0},
                    "visibility": True,
                },
            ],
            "table_config": {
                "columns": [
                    {"key": "test_name", "title": "Investigation", "width_pct": 45.0, "align": "left"},
                    {"key": "result_value", "title": "Observed Value", "width_pct": 25.0, "align": "left"},
                    {"key": "ref_range", "title": "Biological Reference Interval", "width_pct": 30.0, "align": "left"},
                ],
                "font_size_pt": 10.0,
                "row_height_mm": 7.0,
                "border_style": "grid",
                "show_header": True,
            },
        },
        # 4. TDC Plain Paper Bill Slip
        {
            "template_type": "bill",
            "name": "TDC Plain Paper Bill Slip",
            "description": "A5 Landscape Bill Slip on plain paper with lab header box and borders.",
            "is_default": False,
            "paper_size": "A5",
            "width_mm": 210.0,
            "height_mm": 148.0,
            "orientation": "landscape",
            "margin_top_mm": 6.0,
            "margin_bottom_mm": 6.0,
            "margin_left_mm": 8.0,
            "margin_right_mm": 8.0,
            "is_preprinted": False,
            "preprinted_header_height_mm": 0.0,
            "preprinted_footer_height_mm": 0.0,
            "max_rows_per_page": 7,
            "elements": [
                {
                    "id": "bill_header_plain",
                    "type": "text",
                    "static_text": "TDC MEDICAL LABORATORY — CASH BILL",
                    "x_mm": 8.0,
                    "y_mm": 8.0,
                    "width_mm": 194.0,
                    "height_mm": 7.0,
                    "style": {"fontSize": 12, "fontWeight": "bold", "textAlign": "center", "color": "#0284c7"},
                    "visibility": True,
                },
                {
                    "id": "bill_table_plain",
                    "type": "table",
                    "x_mm": 8.0,
                    "y_mm": 45.0,
                    "width_mm": 194.0,
                    "height_mm": 65.0,
                    "style": {"fontSize": 9.5, "rowHeight": 6.5},
                    "visibility": True,
                },
            ],
            "table_config": {
                "columns": [
                    {"key": "sr_no", "title": "Sl #", "width_pct": 10.0, "align": "left"},
                    {"key": "test_name", "title": "Test Description", "width_pct": 68.0, "align": "left"},
                    {"key": "amount", "title": "Rate (₹)", "width_pct": 22.0, "align": "right"},
                ],
                "font_size_pt": 9.5,
                "row_height_mm": 6.5,
                "border_style": "grid",
                "show_header": True,
            },
        },
    ]

def seed_default_templates_if_empty(db: Session) -> None:
    """Seed factory print templates if the database table is empty."""
    count = db.query(PrintTemplate).count()
    if count == 0:
        for tpl in get_factory_templates():
            db.add(PrintTemplate(**tpl))
        db.commit()

def list_templates(db: Session, template_type: Optional[str] = None) -> List[PrintTemplate]:
    """List print templates, optionally filtered by template_type ('bill' or 'result')."""
    seed_default_templates_if_empty(db)
    query = db.query(PrintTemplate)
    if template_type:
        query = query.filter(PrintTemplate.template_type == template_type)
    return query.order_by(PrintTemplate.is_default.desc(), PrintTemplate.id.asc()).all()

def get_template(db: Session, template_id: int) -> Optional[PrintTemplate]:
    """Retrieve template by primary key."""
    seed_default_templates_if_empty(db)
    return db.query(PrintTemplate).filter(PrintTemplate.id == template_id).first()

def get_active_default_template(db: Session, template_type: str) -> Optional[PrintTemplate]:
    """Retrieve the currently active default template for a given template type."""
    seed_default_templates_if_empty(db)
    tpl = (
        db.query(PrintTemplate)
        .filter(PrintTemplate.template_type == template_type, PrintTemplate.is_default == True)
        .first()
    )
    if not tpl:
        tpl = db.query(PrintTemplate).filter(PrintTemplate.template_type == template_type).first()
    return tpl

def create_template(db: Session, data: PrintTemplateCreate) -> PrintTemplate:
    """Create a new custom template."""
    seed_default_templates_if_empty(db)
    # If set as default, unset other defaults for this template_type
    if data.is_default:
        db.query(PrintTemplate).filter(PrintTemplate.template_type == data.template_type).update({"is_default": False})

    new_tpl = PrintTemplate(**data.model_dump())
    db.add(new_tpl)
    db.commit()
    db.refresh(new_tpl)
    return new_tpl

def update_template(db: Session, template_id: int, data: PrintTemplateUpdate) -> Optional[PrintTemplate]:
    """Update existing print template."""
    tpl = get_template(db, template_id)
    if not tpl:
        return None

    update_dict = data.model_dump(exclude_unset=True)
    if update_dict.get("is_default") is True:
        db.query(PrintTemplate).filter(PrintTemplate.template_type == tpl.template_type).update({"is_default": False})

    for key, value in update_dict.items():
        setattr(tpl, key, value)

    db.commit()
    db.refresh(tpl)
    return tpl

def set_default_template(db: Session, template_id: int) -> Optional[PrintTemplate]:
    """Set specified template as the active default for its type."""
    tpl = get_template(db, template_id)
    if not tpl:
        return None

    # Unset other defaults for this type
    db.query(PrintTemplate).filter(PrintTemplate.template_type == tpl.template_type).update({"is_default": False})
    tpl.is_default = True
    db.commit()
    db.refresh(tpl)
    return tpl

def delete_template(db: Session, template_id: int) -> bool:
    """Delete a template (cannot delete if it is the only template of its type)."""
    tpl = get_template(db, template_id)
    if not tpl:
        return False

    same_type_count = db.query(PrintTemplate).filter(PrintTemplate.template_type == tpl.template_type).count()
    if same_type_count <= 1:
        raise ValueError("Cannot delete the only template for this print type.")

    was_default = tpl.is_default
    tpl_type = tpl.template_type

    db.delete(tpl)
    db.commit()

    # If the deleted template was default, appoint the first remaining template as default
    if was_default:
        remaining = db.query(PrintTemplate).filter(PrintTemplate.template_type == tpl_type).first()
        if remaining:
            remaining.is_default = True
            db.commit()

    return True

def reset_to_factory_defaults(db: Session) -> List[PrintTemplate]:
    """Clear existing print templates and re-seed verified factory standards."""
    db.query(PrintTemplate).delete()
    db.commit()
    seed_default_templates_if_empty(db)
    return db.query(PrintTemplate).all()
