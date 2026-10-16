"""API Router for Database Backup and Restoration."""

import os
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.services.backup_service import (
    check_backup_status,
    create_postgres_backup,
    list_all_backups,
    apply_retention_policy,
    DAILY_DIR,
    QUARTERLY_DIR,
)

router = APIRouter()


@router.get("/status")
def get_backup_status(db: Session = Depends(get_db)):
    """Check if backup is already performed and whether new changes exist.
    
    Used by staff prior to shutting down PC.
    """
    return check_backup_status(db)


@router.post("/create")
def perform_backup(
    force: bool = Query(False, description="Force new snapshot even if already up to date"),
    notes: Optional[str] = Query("End-of-day staff backup", description="Audit or clinical reason"),
    is_quarterly: bool = Query(False, description="Flag as a permanent quarterly archive"),
    db: Session = Depends(get_db)
):
    """Trigger a PostgreSQL backup snapshot with smart change-detection."""
    try:
        return create_postgres_backup(
            db=db,
            notes=notes,
            force=force,
            is_quarterly_archive=is_quarterly
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate PostgreSQL backup: {str(e)}"
        )


@router.get("")
def get_backups():
    """List all available backups, file sizes, and retention statuses."""
    return {
        "backups": list_all_backups()
    }


@router.post("/prune")
def run_retention_pruning():
    """Apply 30-day daily retention and preserve quarterly archives."""
    return apply_retention_policy()


@router.get("/download/{filename}")
def download_backup(filename: str):
    """Download a backup file to browser or USB drive."""
    # Prevent directory traversal
    clean_name = os.path.basename(filename)
    for folder in [DAILY_DIR, QUARTERLY_DIR]:
        target_path = os.path.join(folder, clean_name)
        if os.path.isfile(target_path):
            return FileResponse(
                path=target_path,
                filename=clean_name,
                media_type="application/gzip"
            )
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Backup file '{clean_name}' not found."
    )
