"""API Router for Database Backup, Cloud Sync, and Restoration."""

import os
import shutil
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.services.backup_service import (
    check_backup_status,
    create_postgres_backup,
    list_all_backups,
    apply_retention_policy,
    restore_postgres_backup,
    preview_legacy_backup,
    load_manifest,
    save_manifest,
    DAILY_DIR,
    QUARTERLY_DIR,
    UPLOAD_DIR,
)
from app.core.security import get_current_admin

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
def download_backup(filename: str, _admin: bool = Depends(get_current_admin)):
    """Download a backup file to browser or USB drive."""
    clean_name = os.path.basename(filename)
    for folder in [DAILY_DIR, QUARTERLY_DIR, UPLOAD_DIR]:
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


@router.post("/restore-local")
def restore_local_backup(filename: str = Query(..., description="Backup filename to restore"), _admin: bool = Depends(get_current_admin)):
    """Restore database from an existing local snapshot."""
    try:
        return restore_postgres_backup(filename)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Restoration failed: {str(e)}"
        )


@router.post("/restore-upload")
async def upload_and_restore_backup(file: UploadFile = File(...), _admin: bool = Depends(get_current_admin)):
    """Upload a modern BetterLab .sql.gz or .sql file and restore."""
    if not (file.filename.endswith(".sql.gz") or file.filename.endswith(".sql")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File must be a .sql.gz or .sql database backup."
        )

    clean_filename = os.path.basename(file.filename)
    save_path = os.path.join(UPLOAD_DIR, clean_filename)

    with open(save_path, "wb") as f_out:
        shutil.copyfileobj(file.file, f_out)

    try:
        res = restore_postgres_backup(save_path)
        return {
            "success": True,
            "message": f"Successfully uploaded and restored {clean_filename}."
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to restore uploaded backup: {str(e)}"
        )


@router.post("/preview-legacy")
async def preview_legacy_file(file: UploadFile = File(...)):
    """Upload and inspect a legacy Lab Biz V3.6 (.BAC / .bak) file."""
    if not (file.filename.lower().endswith(".bac") or file.filename.lower().endswith(".bak") or file.filename.lower().endswith(".zip")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please select a legacy .BAC, .bak, or .zip archive."
        )

    clean_filename = os.path.basename(file.filename)
    save_path = os.path.join(UPLOAD_DIR, clean_filename)

    with open(save_path, "wb") as f_out:
        shutil.copyfileobj(file.file, f_out)

    try:
        res = preview_legacy_backup(save_path)
        return res
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to inspect legacy backup: {str(e)}"
        )


@router.get("/legacy-files")
def list_legacy_files():
    """List available legacy .BAC, .bak, or .zip files in the backup directory."""
    from app.services.legacy_extraction_service import DEFAULT_BACKUP_FOLDER
    files = []
    if os.path.isdir(DEFAULT_BACKUP_FOLDER):
        for fname in os.listdir(DEFAULT_BACKUP_FOLDER):
            if fname.lower().endswith((".bac", ".bak", ".zip")):
                fpath = os.path.join(DEFAULT_BACKUP_FOLDER, fname)
                sz = os.path.getsize(fpath) / (1024 * 1024)
                mtime = datetime.fromtimestamp(os.path.getmtime(fpath)).strftime("%Y-%m-%d %H:%M")
                files.append({
                    "filename": fname,
                    "filepath": fpath,
                    "size_mb": f"{sz:.2f} MB",
                    "modified": mtime
                })
    files.sort(key=lambda x: x["filename"], reverse=True)
    return {"files": files}


@router.post("/execute-legacy-migration")
def execute_legacy_migration(
    filename: Optional[str] = Query(None, description="Specific legacy .BAC file to migrate"),
    max_bills: int = Query(0, description="Max bills to migrate (0 for all historical records)"),
    db: Session = Depends(get_db),
    _admin: bool = Depends(get_current_admin),
):
    """Trigger verified legacy migration of mapped clinical tables into PostgreSQL."""
    import logging
    from app.services.legacy_extraction_service import execute_full_legacy_migration, DEFAULT_BACKUP_FOLDER
    _logger = logging.getLogger("betterlab.legacy_migration")
    
    target_path = None
    if filename:
        candidate = os.path.join(DEFAULT_BACKUP_FOLDER, os.path.basename(filename))
        if os.path.isfile(candidate):
            target_path = candidate
        else:
            upload_candidate = os.path.join(UPLOAD_DIR, os.path.basename(filename))
            if os.path.isfile(upload_candidate):
                target_path = upload_candidate

    try:
        res = execute_full_legacy_migration(db=db, file_path=target_path, max_bills=max_bills)
        return res
    except Exception as e:
        _logger.error(f"Legacy migration execution failed: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Legacy data extraction failed: {str(e)}"
        )


@router.post("/restore-legacy-upload")
async def upload_and_restore_legacy_backup(
    file: UploadFile = File(...),
    max_bills: int = Query(0, description="Max bills to migrate (0 for all historical records)"),
    db: Session = Depends(get_db),
    _admin: bool = Depends(get_current_admin),
):
    """Upload a legacy Lab Biz V3.6 .BAC, .bak, or .zip file and immediately extract and restore into PostgreSQL."""
    if not (file.filename.lower().endswith(".bac") or file.filename.lower().endswith(".bak") or file.filename.lower().endswith(".zip")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File must be a legacy .BAC, .bak, or .zip archive."
        )

    clean_filename = os.path.basename(file.filename)
    save_path = os.path.join(UPLOAD_DIR, clean_filename)

    with open(save_path, "wb") as f_out:
        shutil.copyfileobj(file.file, f_out)

    try:
        from app.services.legacy_extraction_service import execute_full_legacy_migration
        res = execute_full_legacy_migration(db=db, file_path=save_path, max_bills=max_bills)
        return res
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to restore legacy backup: {str(e)}"
        )


@router.get("/legacy-progress")
async def get_legacy_progress_endpoint():
    """Retrieve real-time legacy extraction and restoration progress."""
    from app.services.legacy_extraction_service import get_legacy_progress
    return get_legacy_progress()


@router.post("/reset-legacy-progress")
async def reset_legacy_progress_endpoint():
    """Reset legacy migration progress tracker."""
    from app.services.legacy_extraction_service import reset_legacy_progress
    reset_legacy_progress()
    return {"success": True}


@router.post("/clear-test-data")
def clear_test_data(
    include_masters: bool = Query(True, description="Also clear tests, parameters, and doctors for a clean slate"),
    db: Session = Depends(get_db),
    _admin: bool = Depends(get_current_admin),
):
    """Clear clinical records (bills, results, patients, doctors, tests) for testing restoration."""
    try:
        from app.services.backup_service import clear_clinical_test_data
        return clear_clinical_test_data(db=db, clear_masters=include_masters)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to clear test data: {str(e)}"
        )


@router.get("/cloud-config")
def get_cloud_config(db: Session = Depends(get_db)):
    """Retrieve Google Drive auto-sync configuration."""
    from app.models.lab_setting import LabSetting
    manifest = load_manifest()
    cfg = manifest.get("google_drive", {
        "enabled": False,
        "target_folder": "",
        "last_sync_time": None
    })
    lab_cfg = db.query(LabSetting).first()
    if lab_cfg:
        if lab_cfg.google_drive_folder:
            cfg["target_folder"] = lab_cfg.google_drive_folder
        if lab_cfg.google_drive_enabled is not None:
            cfg["enabled"] = lab_cfg.google_drive_enabled
    return cfg


@router.post("/cloud-config")
def update_cloud_config(
    enabled: bool = Query(..., description="Enable automatic sync to Google Drive folder"),
    target_folder: str = Query("", description="Path to Google Drive local folder, e.g. G:\\My Drive\\BetterLab_Backups"),
    db: Session = Depends(get_db),
    _admin: bool = Depends(get_current_admin),
):
    """Save Google Drive auto-sync configuration."""
    from app.models.lab_setting import LabSetting
    clean_folder = target_folder.strip()
    manifest = load_manifest()
    manifest["google_drive"] = {
        "enabled": enabled,
        "target_folder": clean_folder,
        "last_sync_time": manifest.get("google_drive", {}).get("last_sync_time")
    }
    save_manifest(manifest)

    lab_cfg = db.query(LabSetting).first()
    if lab_cfg:
        lab_cfg.google_drive_folder = clean_folder
        lab_cfg.google_drive_enabled = enabled
        db.commit()

    return {
        "success": True,
        "message": "Google Drive cloud sync configuration updated.",
        "config": manifest["google_drive"]
    }


@router.post("/sync-cloud/{filename}")
def sync_backup_to_cloud(filename: str, db: Session = Depends(get_db)):
    """Manually copy a quarterly compliance archive to the configured Google Drive folder."""
    from datetime import datetime
    from app.models.lab_setting import LabSetting

    manifest = load_manifest()
    gd_config = manifest.get("google_drive", {})
    target_folder = gd_config.get("target_folder")

    if not target_folder:
        lab_cfg = db.query(LabSetting).first()
        if lab_cfg and lab_cfg.google_drive_folder:
            target_folder = lab_cfg.google_drive_folder

    if not target_folder or not os.path.isdir(target_folder):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Google Drive target folder '{target_folder or 'Not configured'}' does not exist or is not accessible. Please configure the path in Settings."
        )

    clean_name = os.path.basename(filename)
    source_path = None
    lab_cfg = db.query(LabSetting).first()
    custom_storage = lab_cfg.backup_storage_path if lab_cfg and lab_cfg.backup_storage_path else None

    # Search in quarterly and daily dirs (both standard and custom)
    search_dirs = [QUARTERLY_DIR, DAILY_DIR, UPLOAD_DIR]
    if custom_storage and os.path.isdir(custom_storage):
        search_dirs.insert(0, os.path.join(custom_storage, "quarterly"))
        search_dirs.append(os.path.join(custom_storage, "daily"))

    for folder in search_dirs:
        candidate = os.path.join(folder, clean_name)
        if os.path.isfile(candidate):
            source_path = candidate
            break

    if not source_path:
        raise HTTPException(status_code=404, detail=f"Backup file '{clean_name}' not found.")

    # Strictly enforce: Only Quarterly Compliance Archives can be placed in Google Drive
    is_quarterly = False
    for b in manifest.get("backups", []):
        if b.get("filename") == clean_name:
            if b.get("type") == "Quarterly Archive" or "quarterly" in b.get("filepath", "").lower():
                is_quarterly = True
            break
    if not is_quarterly and "quarterly" in source_path.lower():
        is_quarterly = True

    if not is_quarterly:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google Drive folder is strictly reserved for Quarterly Compliance Archives. Daily rolling snapshots remain on local and secondary mirrored storage."
        )

    dest_path = os.path.join(target_folder, clean_name)
    shutil.copy2(source_path, dest_path)

    # Update manifest
    for b in manifest.get("backups", []):
        if b.get("filename") == clean_name:
            b["google_drive_synced"] = True

    now = datetime.now()
    gd_config["last_sync_time"] = now.isoformat()
    gd_config["target_folder"] = target_folder
    manifest["google_drive"] = gd_config
    save_manifest(manifest)

    return {
        "success": True,
        "message": f"Quarterly compliance archive successfully copied to Google Drive: {dest_path}",
        "destination": dest_path
    }


@router.post("/sync-cloud-latest")
def sync_latest_backup_to_cloud(db: Session = Depends(get_db)):
    """Generate and sync the official Quarterly Compliance Archive to Google Drive on command."""
    res = create_postgres_backup(
        db=db,
        notes="On-demand Quarterly Compliance Archive for Google Drive",
        force=True,
        is_quarterly_archive=True
    )
    backup_rec = res.get("backup", {})
    filename = backup_rec.get("filename") or res.get("filename")
    return sync_backup_to_cloud(filename=filename, db=db)
