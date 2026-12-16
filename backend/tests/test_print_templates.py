import pytest
from fastapi.testclient import TestClient

def test_get_print_templates_auto_seeds(client: TestClient):
    """Test retrieving templates and verify auto-seeding of TDC factory templates."""
    response = client.get("/api/print-templates")
    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 4

    # Verify both bill and result templates exist
    bill_tpls = [t for t in data if t["template_type"] == "bill"]
    result_tpls = [t for t in data if t["template_type"] == "result"]
    assert len(bill_tpls) >= 2
    assert len(result_tpls) >= 2

    # Verify at least one default of each type exists
    assert any(t["is_default"] for t in bill_tpls)
    assert any(t["is_default"] for t in result_tpls)

def test_get_active_default_template(client: TestClient):
    """Test retrieving active default template for bill and result."""
    # Active Bill Template
    res_bill = client.get("/api/print-templates/active/bill")
    assert res_bill.status_code == 200
    bill_data = res_bill.json()
    assert bill_data["template_type"] == "bill"
    assert bill_data["is_default"] is True
    assert bill_data["paper_size"] in ["A5", "A4", "Custom"]
    assert "elements" in bill_data

    # Active Result Template
    res_res = client.get("/api/print-templates/active/result")
    assert res_res.status_code == 200
    res_data = res_res.json()
    assert res_data["template_type"] == "result"
    assert res_data["is_default"] is True
    assert res_data["paper_size"] == "A4"
    assert res_data["max_rows_per_page"] >= 10

def test_create_custom_template_with_custom_paper(client: TestClient):
    """Test creating custom template with manual paper dimensions and styled elements."""
    payload = {
        "template_type": "bill",
        "name": "Custom Thermal Roll Bill",
        "description": "Narrow thermal paper roll layout",
        "is_default": False,
        "paper_size": "Custom",
        "width_mm": 80.0,
        "height_mm": 180.0,
        "orientation": "portrait",
        "margin_top_mm": 4.0,
        "margin_bottom_mm": 4.0,
        "margin_left_mm": 4.0,
        "margin_right_mm": 4.0,
        "is_preprinted": False,
        "max_rows_per_page": 6,
        "elements": [
            {
                "id": "thermal_hdr",
                "type": "text",
                "static_text": "TDC QUICK RECEIPT",
                "x_mm": 5.0,
                "y_mm": 5.0,
                "width_mm": 70.0,
                "height_mm": 6.0,
                "style": {"fontSize": 11, "fontWeight": "bold", "textAlign": "center"},
            },
            {
                "id": "b_no",
                "type": "dynamic_token",
                "field_key": "bill_no",
                "label": "Bill No:",
                "x_mm": 5.0,
                "y_mm": 12.0,
                "width_mm": 70.0,
                "height_mm": 5.0,
                "style": {"fontSize": 9},
            },
        ],
        "table_config": {
            "columns": [
                {"key": "test_name", "title": "Test", "width_pct": 70.0, "align": "left"},
                {"key": "amount", "title": "Amt", "width_pct": 30.0, "align": "right"},
            ],
            "font_size_pt": 8.5,
            "row_height_mm": 5.5,
            "border_style": "horizontal_lines",
        },
    }
    response = client.post("/api/print-templates", json=payload)
    assert response.status_code == 201
    created = response.json()
    assert created["id"] is not None
    assert created["name"] == "Custom Thermal Roll Bill"
    assert created["paper_size"] == "Custom"
    assert created["width_mm"] == 80.0
    assert created["height_mm"] == 180.0
    assert len(created["elements"]) == 2
    assert created["max_rows_per_page"] == 6

def test_update_print_template(client: TestClient):
    """Test updating existing template layout and properties."""
    # First get an existing template
    res = client.get("/api/print-templates?template_type=bill")
    tpl = res.json()[0]
    tpl_id = tpl["id"]

    update_payload = {
        "max_rows_per_page": 10,
        "margin_top_mm": 7.5,
        "elements": tpl["elements"] + [
            {
                "id": "custom_note_elem",
                "type": "text",
                "static_text": "Thank you for trusting TDC Laboratory",
                "x_mm": 10.0,
                "y_mm": 130.0,
                "width_mm": 150.0,
                "height_mm": 6.0,
                "style": {"fontSize": 8.5, "fontStyle": "italic"},
            }
        ],
    }
    update_res = client.put(f"/api/print-templates/{tpl_id}", json=update_payload)
    assert update_res.status_code == 200
    updated = update_res.json()
    assert updated["max_rows_per_page"] == 10
    assert updated["margin_top_mm"] == 7.5
    assert len(updated["elements"]) == len(tpl["elements"]) + 1

def test_set_default_print_template(client: TestClient):
    """Test switching the active default template."""
    res = client.get("/api/print-templates?template_type=bill")
    tpls = res.json()
    assert len(tpls) >= 2

    # Find a non-default template
    non_default = next(t for t in tpls if not t["is_default"])
    target_id = non_default["id"]

    patch_res = client.patch(f"/api/print-templates/{target_id}/set-default")
    assert patch_res.status_code == 200
    data = patch_res.json()
    assert data["id"] == target_id
    assert data["is_default"] is True

    # Verify only this template is default for bill
    all_bills = client.get("/api/print-templates?template_type=bill").json()
    defaults = [t for t in all_bills if t["is_default"]]
    assert len(defaults) == 1
    assert defaults[0]["id"] == target_id

def test_reset_factory_templates(client: TestClient):
    """Test resetting all templates back to factory default presets."""
    reset_res = client.post("/api/print-templates/reset-defaults")
    assert reset_res.status_code == 200
    data = reset_res.json()
    assert len(data) >= 4
    assert any(t["name"] == "TDC Pre-printed Bill Slip" and t["is_default"] for t in data)
    assert any(t["name"] == "TDC Pre-printed Result Letterhead" and t["is_default"] for t in data)
