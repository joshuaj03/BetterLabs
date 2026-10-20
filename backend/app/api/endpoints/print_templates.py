from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.schemas.print_template import (
    PrintTemplateCreate,
    PrintTemplateUpdate,
    PrintTemplateOut,
)
from app.services import print_template_service

router = APIRouter()

@router.get("", response_model=List[PrintTemplateOut])
def get_print_templates(
    template_type: Optional[str] = Query(None, description="Filter by 'bill' or 'result'"),
    db: Session = Depends(get_db),
):
    """Retrieve all diagnostic print templates."""
    return print_template_service.list_templates(db, template_type)

@router.get("/active/{template_type}", response_model=PrintTemplateOut)
def get_active_print_template(
    template_type: str,
    db: Session = Depends(get_db),
):
    """Get the currently active default template for 'bill' or 'result'."""
    tpl = print_template_service.get_active_default_template(db, template_type)
    if not tpl:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No active template found for '{template_type}'.",
        )
    return tpl

@router.get("/{template_id}", response_model=PrintTemplateOut)
def get_print_template_by_id(
    template_id: int,
    db: Session = Depends(get_db),
):
    """Get single print template by ID."""
    tpl = print_template_service.get_template(db, template_id)
    if not tpl:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Template #{template_id} not found.",
        )
    return tpl

@router.post("", response_model=PrintTemplateOut, status_code=status.HTTP_201_CREATED)
def create_print_template(
    payload: PrintTemplateCreate,
    db: Session = Depends(get_db),
):
    """Create a new custom print template."""
    return print_template_service.create_template(db, payload)

@router.put("/{template_id}", response_model=PrintTemplateOut)
def update_print_template(
    template_id: int,
    payload: PrintTemplateUpdate,
    db: Session = Depends(get_db),
):
    """Update layout, geometry, margins, elements, or table config of a print template."""
    updated = print_template_service.update_template(db, template_id, payload)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Template #{template_id} not found.",
        )
    return updated

@router.patch("/{template_id}/set-default", response_model=PrintTemplateOut)
def set_default_print_template(
    template_id: int,
    db: Session = Depends(get_db),
):
    """Set the specified template as the active default for its print type."""
    tpl = print_template_service.set_default_template(db, template_id)
    if not tpl:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Template #{template_id} not found.",
        )
    return tpl

@router.post("/reset-defaults", response_model=List[PrintTemplateOut])
def reset_factory_templates(
    db: Session = Depends(get_db),
):
    """Restore TDC factory standard templates for both bills and results."""
    return print_template_service.reset_to_factory_defaults(db)

@router.delete("/{template_id}")
def delete_print_template(
    template_id: int,
    db: Session = Depends(get_db),
):
    """Delete a custom template."""
    try:
        success = print_template_service.delete_template(db, template_id)
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Template #{template_id} not found.",
            )
        return {"status": "success", "message": f"Template #{template_id} deleted successfully."}
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
