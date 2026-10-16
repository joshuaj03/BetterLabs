"""Database Backup, Retention, and Restoration Service for BetterLab.

Enforces:
1. Native PostgreSQL snapshots using pg_dump with gzip compression.
2. Smart change-watermark detection: Checks whether any bills, results, patients,
   or master parameters have been modified since the last backup.
3. Automated retention policy: Retains rolling 30-day daily backups and preserves
   one permanent archival snapshot per calendar quarter (Q1-Q4) to avoid disk saturation
   on Windows 7 / 4GB RAM lab host machines.
"""

import os
import glob
import json
import gzip
import shutil
import hashlib
import logging
import subprocess
from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List, Optional
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.core.config import settings

logger = logging.getLogger("betterlab.backup")

BACKUP_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "backups"))
DAILY_DIR = os.path.join(BACKUP_DIR, "daily")
QUARTERLY_DIR = os.path.join(BACKUP_DIR, "quarterly")
MANIFEST_FILE = os.path.join(BACKUP_DIR, "backups_manifest.json")


def ensure_backup_directories():
    """Ensure backup storage directories exist."""
    os.makedirs(DAILY_DIR, exist_ok=True)
    os.makedirs(QUARTERLY_DIR, exist_ok=True)
    if not os.path.exists(MANIFEST_FILE):
        with open(MANIFEST_FILE, "w", encoding="utf-8") as f:
            json.dump({"backups": [], "last_backup_time": None}, f, indent=2)


def get_pg_tool_path(tool_name: str = "pg_dump") -> Optional[str]:
    """Find pg_dump or psql executable on Windows or system PATH."""
    exe_name = f"{tool_name}.exe" if os.name == "nt" else tool_name

    # 1. Check system PATH
    found_in_path = shutil.which(tool_name)
    if found_in_path:
        return found_in_path

    # 2. Check standard Windows PostgreSQL install paths (PostgreSQL 14 / 15 / 16 / 17 / 18)
    if os.name == "nt":
        base_candidates = [
            r"C:\Program Files\PostgreSQL",
            r"C:\Program Files (x86)\PostgreSQL",
        ]
        for base in base_candidates:
            if os.path.isdir(base):
                # Search version folders in descending order (e.g. 18, 14, 13)
                versions = sorted(os.listdir(base), reverse=True)
                for v in versions:
                    exe_path = os.path.join(base, v, "bin", exe_name)
                    if os.path.isfile(exe_path):
                        return exe_path

    return None


def load_manifest() -> Dict[str, Any]:
    """Load backup manifest tracking timestamps, file sizes, and retention."""
    ensure_backup_directories()
    try:
        with open(MANIFEST_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        logger.warning(f"Could not read backup manifest: {e}")
        return {"backups": [], "last_backup_time": None}


def save_manifest(data: Dict[str, Any]):
    """Persist backup manifest."""
    ensure_backup_directories()
    with open(MANIFEST_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, default=str)


def get_latest_data_change_time(db: Session) -> Optional[datetime]:
    """Query the most recent update/creation timestamp across all operational tables."""
    queries = [
        "SELECT MAX(updated_at) FROM bills WHERE is_cancelled = false",
        "SELECT MAX(created_at) FROM bills",
        "SELECT MAX(updated_at) FROM lab_results",
        "SELECT MAX(created_at) FROM lab_results",
        "SELECT MAX(updated_at) FROM patients",
        "SELECT MAX(created_at) FROM patients",
        "SELECT MAX(updated_at) FROM doctors",
        "SELECT MAX(updated_at) FROM employees",
    ]

    timestamps: List[datetime] = []
    for q in queries:
        try:
            val = db.execute(text(q)).scalar()
            if val is not None:
                if isinstance(val, datetime):
                    if val.tzinfo is None:
                        val = val.replace(tzinfo=timezone.utc)
                    timestamps.append(val)
        except Exception:
            pass

    return max(timestamps) if timestamps else None


def check_backup_status(db: Session) -> Dict[str, Any]:
    """Check if a backup has already been performed since the last database modification.
    
    Used when staff click 'Backup Now' right before shutting down the PC.
    """
    manifest = load_manifest()
    last_backup_str = manifest.get("last_backup_time")
    last_backup_dt = None
    if last_backup_str:
        try:
            last_backup_dt = datetime.fromisoformat(last_backup_str)
            if last_backup_dt.tzinfo is None:
                last_backup_dt = last_backup_dt.replace(tzinfo=timezone.utc)
        except Exception:
            pass

    latest_change_dt = get_latest_data_change_time(db)
    now_utc = datetime.now(timezone.utc)

    # Determine if backup is already up to date
    if last_backup_dt is None:
        has_unbacked_changes = True
        is_up_to_date = False
        message = "No backup has been recorded yet. Please run an initial backup."
    elif latest_change_dt is None:
        has_unbacked_changes = False
        is_up_to_date = True
        message = "No clinical or billing records present. Backup is up to date."
    elif last_backup_dt >= latest_change_dt:
        has_unbacked_changes = False
        is_up_to_date = True
        message = (
            f"Backup is already up to date! Last backup was performed on "
            f"{last_backup_dt.strftime('%d-%b-%Y at %I:%M %p')}. "
            f"No new bills or results have been modified since. The system is safe to shut down."
        )
    else:
        has_unbacked_changes = True
        is_up_to_date = False
        message = (
            f"New clinical or billing modifications were recorded since the last backup "
            f"({latest_change_dt.strftime('%I:%M %p')}). Please perform an end-of-day backup before closing."
        )

    # Get quick stats for today
    today_start = datetime(now_utc.year, now_utc.month, now_utc.day, tzinfo=timezone.utc)
    bills_today = 0
    results_today = 0
    try:
        bills_today = db.execute(
            text("SELECT COUNT(*) FROM bills WHERE created_at >= :start"),
            {"start": today_start}
        ).scalar() or 0
        results_today = db.execute(
            text("SELECT COUNT(*) FROM lab_results WHERE created_at >= :start"),
            {"start": today_start}
        ).scalar() or 0
    except Exception:
        pass

    return {
        "is_up_to_date": is_up_to_date,
        "has_unbacked_changes": has_unbacked_changes,
        "last_backup_time": last_backup_dt.isoformat() if last_backup_dt else None,
        "last_change_time": latest_change_dt.isoformat() if latest_change_dt else None,
        "bills_today": bills_today,
        "results_today": results_today,
        "message": message,
    }


def create_postgres_backup(
    db: Session,
    notes: Optional[str] = "End-of-day manual backup",
    force: bool = False,
    is_quarterly_archive: bool = False
) -> Dict[str, Any]:
    """Execute pg_dump to produce a compressed .sql.gz PostgreSQL backup."""
    ensure_backup_directories()
    now = datetime.now(timezone.utc)

    # If not forced, check if already up to date
    if not force:
        status = check_backup_status(db)
        if status["is_up_to_date"]:
            return {
                "success": True,
                "already_up_to_date": True,
                "message": status["message"],
                "last_backup_time": status["last_backup_time"]
            }

    pg_dump_bin = get_pg_tool_path("pg_dump")
    if not pg_dump_bin:
        raise RuntimeError("PostgreSQL utility 'pg_dump' could not be found on PATH or Program Files.")

    timestamp_str = now.strftime("%Y%m%d_%H%M%S")
    target_folder = QUARTERLY_DIR if is_quarterly_archive else DAILY_DIR
    filename = f"betterlab_backup_{timestamp_str}.sql.gz"
    filepath = os.path.join(target_folder, filename)

    # Build pg_dump command
    # Env for password
    env = os.environ.copy()
    env["PGPASSWORD"] = settings.POSTGRES_PASSWORD

    cmd = [
        pg_dump_bin,
        "-h", settings.POSTGRES_SERVER,
        "-p", str(settings.POSTGRES_PORT),
        "-U", settings.POSTGRES_USER,
        "-d", settings.POSTGRES_DB,
        "--no-owner",
        "--no-privileges",
        "--clean",
        "--if-exists",
    ]

    logger.info(f"Running pg_dump command to {filepath}...")
    try:
        proc = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            env=env
        )
        
        # Stream output directly through gzip to minimize disk footprint
        with gzip.open(filepath, "wb") as gz_out:
            shutil.copyfileobj(proc.stdout, gz_out)

        _, stderr = proc.communicate()
        if proc.returncode != 0:
            if os.path.exists(filepath):
                os.remove(filepath)
            err_msg = stderr.decode("utf-8", errors="ignore")
            raise RuntimeError(f"pg_dump failed with code {proc.returncode}: {err_msg}")

    except Exception as e:
        logger.error(f"Backup generation error: {e}")
        if os.path.exists(filepath):
            os.remove(filepath)
        raise

    file_size_bytes = os.path.getsize(filepath)
    # Calculate sha256 checksum
    hasher = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(65536):
            hasher.update(chunk)
    checksum = hasher.hexdigest()

    # Determine quarter e.g. Q1-2026
    quarter = f"Q{(now.month - 1) // 3 + 1}-{now.year}"
    backup_type = "Quarterly Archive" if is_quarterly_archive else "Daily Snapshot"

    backup_record = {
        "filename": filename,
        "filepath": filepath,
        "type": backup_type,
        "quarter": quarter,
        "created_at": now.isoformat(),
        "size_bytes": file_size_bytes,
        "size_formatted": f"{file_size_bytes / (1024 * 1024):.2f} MB",
        "checksum": checksum,
        "notes": notes,
        "google_drive_synced": False,
    }

    manifest = load_manifest()
    manifest["last_backup_time"] = now.isoformat()
    manifest["backups"].insert(0, backup_record)
    save_manifest(manifest)

    # Run automated retention cleanup
    prune_result = apply_retention_policy()

    return {
        "success": True,
        "already_up_to_date": False,
        "backup": backup_record,
        "retention_summary": prune_result,
        "message": f"Backup completed successfully ({backup_record['size_formatted']}). System is safe to shut down."
    }


def apply_retention_policy() -> Dict[str, Any]:
    """Enforce retention rules:
    - Retain daily backups for 30 days.
    - Beyond 30 days, retain 1 archival backup per quarter in `quarterly/`.
    - Prune excess daily snapshots to prevent disk exhaustion on Windows 7 host PC.
    """
    ensure_backup_directories()
    now = datetime.now(timezone.utc)
    cutoff_30_days = now - timedelta(days=30)

    manifest = load_manifest()
    updated_backups = []
    pruned_count = 0
    preserved_quarterly_count = 0

    # Group older backups by quarter to ensure exactly 1 is kept per quarter
    older_by_quarter: Dict[str, List[Dict[str, Any]]] = {}

    for record in manifest.get("backups", []):
        try:
            created_at = datetime.fromisoformat(record["created_at"])
            if created_at.tzinfo is None:
                created_at = created_at.replace(tzinfo=timezone.utc)
        except Exception:
            created_at = now

        # Retain if within 30 days or explicitly quarterly
        if created_at >= cutoff_30_days or record.get("type") == "Quarterly Archive":
            if os.path.exists(record.get("filepath", "")):
                updated_backups.append(record)
        else:
            # Older than 30 days
            q_key = record.get("quarter", f"Q{(created_at.month - 1) // 3 + 1}-{created_at.year}")
            older_by_quarter.setdefault(q_key, []).append(record)

    # For older quarters, keep the most recent backup as a permanent quarterly archive
    for q_key, recs in older_by_quarter.items():
        # sort newest first
        recs.sort(key=lambda x: x.get("created_at", ""), reverse=True)
        keeper = recs[0]
        keeper["type"] = "Quarterly Archive"

        # Move file to quarterly folder if not already there
        old_path = keeper.get("filepath", "")
        if os.path.exists(old_path):
            new_path = os.path.join(QUARTERLY_DIR, keeper["filename"])
            if old_path != new_path:
                shutil.move(old_path, new_path)
                keeper["filepath"] = new_path
            updated_backups.append(keeper)
            preserved_quarterly_count += 1

        # Delete any other daily files from that older quarter
        for discard in recs[1:]:
            fpath = discard.get("filepath", "")
            if os.path.exists(fpath):
                try:
                    os.remove(fpath)
                    pruned_count += 1
                except Exception as e:
                    logger.warning(f"Could not delete pruned backup {fpath}: {e}")

    # Re-sort manifest newest first
    updated_backups.sort(key=lambda x: x.get("created_at", ""), reverse=True)
    manifest["backups"] = updated_backups
    save_manifest(manifest)

    return {
        "pruned_files_count": pruned_count,
        "quarterly_archives_preserved": preserved_quarterly_count,
        "total_active_backups": len(updated_backups),
    }


def list_all_backups() -> List[Dict[str, Any]]:
    """Return list of all locally available backups."""
    ensure_backup_directories()
    manifest = load_manifest()
    backups = []
    
    for rec in manifest.get("backups", []):
        fpath = rec.get("filepath", "")
        if os.path.isfile(fpath):
            rec["exists_on_disk"] = True
            rec["size_bytes"] = os.path.getsize(fpath)
            rec["size_formatted"] = f"{rec['size_bytes'] / (1024 * 1024):.2f} MB"
            backups.append(rec)

    return backups
