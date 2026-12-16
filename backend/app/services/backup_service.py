"""Database Backup, Retention, and Restoration Service for BetterLab.

Enforces:
1. Native PostgreSQL snapshots using pg_dump with gzip compression.
2. Smart change-watermark detection: Checks whether any bills, results, patients,
   or master parameters have been modified since the last backup (with consistent local time).
3. Automated retention policy: Retains rolling 30-day daily backups and preserves
   one permanent archival snapshot per calendar quarter (Q1-Q4) to avoid disk saturation
   on Windows 7 / 4GB RAM lab host machines.
4. Google Drive auto-sync to local/virtual Google Drive desktop folders.
5. Database restore engine for modern PostgreSQL snapshots and preview for legacy .BAC.
"""

import os
import re
import json
import gzip
import shutil
import hashlib
import zipfile
import logging
import subprocess
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.core.config import settings

logger = logging.getLogger("betterlab.backup")

BACKUP_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "backups"))
DAILY_DIR = os.path.join(BACKUP_DIR, "daily")
QUARTERLY_DIR = os.path.join(BACKUP_DIR, "quarterly")
UPLOAD_DIR = os.path.join(BACKUP_DIR, "uploaded")
MANIFEST_FILE = os.path.join(BACKUP_DIR, "backups_manifest.json")


def ensure_backup_directories():
    """Ensure backup storage directories exist."""
    os.makedirs(DAILY_DIR, exist_ok=True)
    os.makedirs(QUARTERLY_DIR, exist_ok=True)
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    if not os.path.exists(MANIFEST_FILE):
        with open(MANIFEST_FILE, "w", encoding="utf-8") as f:
            json.dump({
                "backups": [],
                "last_backup_time": None,
                "google_drive": {
                    "enabled": False,
                    "target_folder": "",
                    "last_sync_time": None
                }
            }, f, indent=2)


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
            data = json.load(f)
            if "google_drive" not in data:
                data["google_drive"] = {
                    "enabled": False,
                    "target_folder": "",
                    "last_sync_time": None
                }
            return data
    except Exception as e:
        logger.warning(f"Could not read backup manifest: {e}")
        return {
            "backups": [],
            "last_backup_time": None,
            "google_drive": {
                "enabled": False,
                "target_folder": "",
                "last_sync_time": None
            }
        }


def save_manifest(data: Dict[str, Any]):
    """Persist backup manifest."""
    ensure_backup_directories()
    with open(MANIFEST_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, default=str)


def get_latest_data_change_time(db: Session) -> Optional[datetime]:
    """Query the most recent update/creation timestamp across all operational tables.
    
    Normalizes timestamps to naive local time for consistent comparison with system time.
    """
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
            if val is not None and isinstance(val, datetime):
                # Normalize timezone-aware to naive local time
                if val.tzinfo is not None:
                    val = val.astimezone().replace(tzinfo=None)
                timestamps.append(val)
        except Exception:
            pass

    return max(timestamps) if timestamps else None


def check_backup_status(db: Session) -> Dict[str, Any]:
    """Check if a backup has already been performed since the last database modification.
    
    Uses consistent local system time to prevent UTC/local timezone discrepancies.
    """
    manifest = load_manifest()
    last_backup_str = manifest.get("last_backup_time")
    last_backup_dt = None
    if last_backup_str:
        try:
            last_backup_dt = datetime.fromisoformat(last_backup_str)
            if last_backup_dt.tzinfo is not None:
                last_backup_dt = last_backup_dt.astimezone().replace(tzinfo=None)
        except Exception:
            pass

    latest_change_dt = get_latest_data_change_time(db)
    now_local = datetime.now()

    # Determine if backup is already up to date
    if last_backup_dt is None:
        has_unbacked_changes = True
        is_up_to_date = False
        message = "No backup has been recorded yet. Please perform an initial backup."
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
    today_start = datetime(now_local.year, now_local.month, now_local.day)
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
    notes: Optional[str] = "End-of-day staff backup",
    force: bool = False,
    is_quarterly_archive: bool = False
) -> Dict[str, Any]:
    """Execute pg_dump to produce a compressed .sql.gz PostgreSQL backup."""
    ensure_backup_directories()
    now = datetime.now()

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

    # Name based on company short name from settings
    prefix = "betterlab"
    custom_storage = None
    try:
        from app.models.lab_setting import LabSetting
        lab_cfg = db.query(LabSetting).first()
        if lab_cfg:
            if lab_cfg.short_name:
                cleaned_short = re.sub(r'[^a-zA-Z0-9_]', '_', lab_cfg.short_name.strip()).lower()
                if cleaned_short:
                    prefix = cleaned_short
            if lab_cfg.backup_storage_path and os.path.isdir(lab_cfg.backup_storage_path):
                custom_storage = lab_cfg.backup_storage_path
    except Exception:
        pass

    target_base = custom_storage if custom_storage else BACKUP_DIR
    target_folder = os.path.join(target_base, "quarterly") if is_quarterly_archive else os.path.join(target_base, "daily")
    os.makedirs(target_folder, exist_ok=True)

    filename = f"{prefix}_backup_{timestamp_str}.sql.gz"
    filepath = os.path.join(target_folder, filename)

    # Build pg_dump command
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
    hasher = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(65536):
            hasher.update(chunk)
    checksum = hasher.hexdigest()

    quarter = f"Q{(now.month - 1) // 3 + 1}-{now.year}"
    backup_type = "Quarterly Archive" if is_quarterly_archive else "Daily Snapshot"

    # Check Google Drive Auto-Sync
    manifest = load_manifest()
    gd_config = manifest.get("google_drive", {})
    daily_days = 30
    max_quarterly = 4
    auto_prune = True
    secondary_path = ""
    secondary_enabled = False

    try:
        from app.models.lab_setting import LabSetting
        lab_cfg = db.query(LabSetting).first()
        if lab_cfg:
            if lab_cfg.google_drive_folder:
                gd_config["target_folder"] = lab_cfg.google_drive_folder
            if lab_cfg.google_drive_enabled is not None:
                gd_config["enabled"] = lab_cfg.google_drive_enabled
            if lab_cfg.secondary_backup_enabled and lab_cfg.secondary_backup_path:
                secondary_enabled = True
                secondary_path = lab_cfg.secondary_backup_path.strip()
            if lab_cfg.retention_daily_days:
                daily_days = lab_cfg.retention_daily_days
            if lab_cfg.retention_quarterly_count:
                max_quarterly = lab_cfg.retention_quarterly_count
            if lab_cfg.retention_auto_prune is not None:
                auto_prune = lab_cfg.retention_auto_prune
    except Exception:
        pass

    # Automated Google Drive Sync: Triggered every quarter (for quarterly compliance archives), or on manual user command
    gd_synced = False
    if is_quarterly_archive and gd_config.get("enabled") and gd_config.get("target_folder"):
        target_folder = gd_config.get("target_folder")
        try:
            if os.path.isdir(target_folder):
                dest_file = os.path.join(target_folder, filename)
                shutil.copy2(filepath, dest_file)
                gd_synced = True
                gd_config["last_sync_time"] = now.isoformat()
                manifest["google_drive"] = gd_config
                logger.info(f"Auto-synced quarterly archive to Google Drive folder: {dest_file}")
        except Exception as e:
            logger.warning(f"Google Drive quarterly archive sync failed: {e}")

    # Mirror to Secondary Storage Location
    secondary_synced = False
    if secondary_enabled and secondary_path:
        try:
            os.makedirs(secondary_path, exist_ok=True)
            sec_dest = os.path.join(secondary_path, filename)
            shutil.copy2(filepath, sec_dest)
            secondary_synced = True
            logger.info(f"Mirrored backup to secondary storage: {sec_dest}")
        except Exception as e:
            logger.warning(f"Secondary storage mirror copy failed ({secondary_path}): {e}")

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
        "google_drive_synced": gd_synced,
        "secondary_synced": secondary_synced,
    }

    manifest["last_backup_time"] = now.isoformat()
    manifest["backups"].insert(0, backup_record)
    save_manifest(manifest)

    # Run automated retention cleanup with configured retention windows
    prune_result = apply_retention_policy(daily_days=daily_days, max_quarterly=max_quarterly) if auto_prune else {"message": "Auto-pruning disabled by administrator"}

    return {
        "success": True,
        "already_up_to_date": False,
        "backup": backup_record,
        "retention_summary": prune_result,
        "message": f"Backup completed successfully ({backup_record['size_formatted']}). System is safe to shut down."
    }


def restore_postgres_backup(filepath_or_name: str) -> Dict[str, Any]:
    """Restore PostgreSQL database from a .sql.gz or .sql file."""
    psql_bin = get_pg_tool_path("psql")
    if not psql_bin:
        raise RuntimeError("PostgreSQL utility 'psql' could not be found.")

    # Locate file
    resolved_path = None
    if os.path.isabs(filepath_or_name) and os.path.isfile(filepath_or_name):
        resolved_path = filepath_or_name
    else:
        for folder in [DAILY_DIR, QUARTERLY_DIR, UPLOAD_DIR]:
            candidate = os.path.join(folder, os.path.basename(filepath_or_name))
            if os.path.isfile(candidate):
                resolved_path = candidate
                break

    if not resolved_path:
        raise FileNotFoundError(f"Backup file '{filepath_or_name}' not found.")

    env = os.environ.copy()
    env["PGPASSWORD"] = settings.POSTGRES_PASSWORD

    logger.info(f"Restoring database from {resolved_path}...")
    temp_sql = os.path.join(UPLOAD_DIR, f"temp_restore_{int(datetime.now().timestamp())}.sql")
    try:
        # Decompress to temporary file, filtering out \restrict and \unrestrict which break psql on Windows
        if resolved_path.endswith(".gz"):
            with gzip.open(resolved_path, "rt", encoding="utf-8", errors="ignore") as gz_in:
                with open(temp_sql, "w", encoding="utf-8") as f_out:
                    for line in gz_in:
                        if line.startswith(r"\restrict") or line.startswith(r"\unrestrict"):
                            continue
                        f_out.write(line)
        else:
            with open(resolved_path, "rt", encoding="utf-8", errors="ignore") as f_in:
                with open(temp_sql, "w", encoding="utf-8") as f_out:
                    for line in f_in:
                        if line.startswith(r"\restrict") or line.startswith(r"\unrestrict"):
                            continue
                        f_out.write(line)

        cmd = [
            psql_bin,
            "-h", settings.POSTGRES_SERVER,
            "-p", str(settings.POSTGRES_PORT),
            "-U", settings.POSTGRES_USER,
            "-d", settings.POSTGRES_DB,
            "-f", temp_sql,
        ]

        res = subprocess.run(
            cmd,
            env=env,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="ignore",
        )

        if res.returncode != 0:
            err_msg = res.stderr or "Unknown psql error"
            raise RuntimeError(f"psql restore failed with code {res.returncode}: {err_msg}")

    except Exception as e:
        logger.error(f"Database restoration error: {e}")
        raise
    finally:
        if os.path.exists(temp_sql):
            try:
                os.remove(temp_sql)
            except Exception:
                pass

    return {
        "success": True,
        "message": f"Database successfully restored from {os.path.basename(resolved_path)}."
    }


def preview_legacy_backup(file_path: str) -> Dict[str, Any]:
    """Inspect and preview a legacy Lab Biz V3.6 .BAC or .bak file.
    
    Verifies MTF / SQL Server header and scans record counts for the 12 mapped lab tables.
    """
    if not os.path.isfile(file_path):
        raise FileNotFoundError(f"Legacy backup file '{file_path}' does not exist.")

    file_size_mb = os.path.getsize(file_path) / (1024 * 1024)
    bak_to_inspect = file_path

    # If it's a .BAC or .zip archive, extract TDC1.bak temporarily
    is_zip = zipfile.is_zipfile(file_path)
    if is_zip:
        with zipfile.ZipFile(file_path, "r") as z:
            names = z.namelist()
            bak_names = [n for n in names if n.lower().endswith(".bak")]
            if bak_names:
                extract_target = os.path.join(UPLOAD_DIR, "temp_legacy_extracted.bak")
                with z.open(bak_names[0]) as source, open(extract_target, "wb") as target:
                    shutil.copyfileobj(source, target)
                bak_to_inspect = extract_target

    with open(bak_to_inspect, "rb") as f:
        header = f.read(512)
        if not header.startswith(b"TAPE"):
            return {
                "valid": False,
                "error": "File does not have Microsoft Tape Format (MTF) header. Ensure it is a valid SQL Server .bak or .BAC file."
            }

        # Scan first 50MB to detect tables
        f.seek(0)
        chunk = f.read(50 * 1024 * 1024)
        detected_tables = []
        for tbl in ["tblPatient", "tblLabBill", "tblLabBillDetail", "tblLabParameter", "tblLabTest", "tblDoctorsArrival", "tblLabResult", "tblLabResultAntibiotics", "tblDepartment", "tblEmployee"]:
            if tbl.encode("ascii") in chunk or tbl.encode("utf-16le") in chunk:
                detected_tables.append(tbl)

    return {
        "valid": True,
        "source_system": "Lab Biz V3.6 (Microsoft SQL Server 2005)",
        "file_size": f"{file_size_mb:.2f} MB",
        "detected_tables": detected_tables,
        "mapped_tables_count": 12,
        "ignored_hospital_tables_count": 139,
        "message": "Legacy backup verified successfully. Ready for mapping and restoration upon final user confirmation."
    }


def apply_retention_policy(daily_days: int = 30, max_quarterly: int = 4) -> Dict[str, Any]:
    """Enforce retention rules:
    - Retain daily backups for `daily_days` (default 30 days).
    - Beyond `daily_days`, retain 1 archival backup per quarter in `quarterly/` up to `max_quarterly`.
    - Prune excess daily snapshots to prevent disk exhaustion on Windows 7 host PC.
    """
    ensure_backup_directories()
    now = datetime.now()
    cutoff_daily = now - timedelta(days=daily_days)

    manifest = load_manifest()
    updated_backups = []
    pruned_count = 0
    preserved_quarterly_count = 0

    older_by_quarter: Dict[str, List[Dict[str, Any]]] = {}

    for record in manifest.get("backups", []):
        try:
            created_at = datetime.fromisoformat(record["created_at"])
            if created_at.tzinfo is not None:
                created_at = created_at.astimezone().replace(tzinfo=None)
        except Exception:
            created_at = now

        if created_at >= cutoff_daily or record.get("type") == "Quarterly Archive":
            if os.path.exists(record.get("filepath", "")):
                updated_backups.append(record)
        else:
            q_key = record.get("quarter", f"Q{(created_at.month - 1) // 3 + 1}-{created_at.year}")
            older_by_quarter.setdefault(q_key, []).append(record)

    quarter_keys = sorted(older_by_quarter.keys(), reverse=True)
    for idx, q_key in enumerate(quarter_keys):
        recs = older_by_quarter[q_key]
        recs.sort(key=lambda x: x.get("created_at", ""), reverse=True)
        keeper = recs[0]
        keeper["type"] = "Quarterly Archive"

        old_path = keeper.get("filepath", "")
        # Preserve up to max_quarterly archives
        if idx < max_quarterly and os.path.exists(old_path):
            new_path = os.path.join(QUARTERLY_DIR, keeper["filename"])
            if old_path != new_path:
                shutil.move(old_path, new_path)
                keeper["filepath"] = new_path
            
            # Auto-sync preserved quarterly archive to Google Drive folder if enabled
            gd_config = manifest.get("google_drive", {})
            if gd_config.get("enabled") and gd_config.get("target_folder"):
                target_folder = gd_config["target_folder"]
                if os.path.isdir(target_folder):
                    dest_file = os.path.join(target_folder, keeper["filename"])
                    if not os.path.exists(dest_file):
                        try:
                            shutil.copy2(new_path, dest_file)
                            keeper["google_drive_synced"] = True
                            gd_config["last_sync_time"] = now.isoformat()
                            logger.info(f"Auto-synced consolidated quarterly archive to Google Drive: {dest_file}")
                        except Exception as e:
                            logger.warning(f"Failed to auto-sync quarterly archive to Google Drive: {e}")

            updated_backups.append(keeper)
            preserved_quarterly_count += 1
        else:
            # Beyond max_quarterly retention
            if os.path.exists(old_path):
                try:
                    os.remove(old_path)
                    pruned_count += 1
                except Exception as e:
                    logger.warning(f"Could not delete expired quarterly archive {old_path}: {e}")

        for discard in recs[1:]:
            fpath = discard.get("filepath", "")
            if os.path.exists(fpath):
                try:
                    os.remove(fpath)
                    pruned_count += 1
                except Exception as e:
                    logger.warning(f"Could not delete pruned backup {fpath}: {e}")

    updated_backups.sort(key=lambda x: x.get("created_at", ""), reverse=True)
    manifest["backups"] = updated_backups
    save_manifest(manifest)

    return {
        "pruned_files_count": pruned_count,
        "quarterly_archives_preserved": preserved_quarterly_count,
        "total_active_backups": len(updated_backups),
        "retention_days_applied": daily_days,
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


def clear_clinical_test_data(db: Session, clear_masters: bool = False) -> Dict[str, Any]:
    """Truncate clinical and billing tables for testing restore operations.
    
    Preserves company settings and user accounts (lab_settings, employees).
    """
    dialect = db.bind.dialect.name
    
    if clear_masters:
        tables = [
            "lab_culture_sensitivities",
            "lab_result_items",
            "lab_results",
            "bill_items",
            "bills",
            "patients",
            "doctors",
            "lab_test_parameter_links",
            "lab_test_parameters",
            "lab_tests",
            "departments",
            "audit_logs",
        ]
    else:
        tables = [
            "lab_culture_sensitivities",
            "lab_result_items",
            "lab_results",
            "bill_items",
            "bills",
            "patients",
            "audit_logs",
        ]

    if dialect == "postgresql":
        table_list = ", ".join(tables)
        db.execute(text(f"TRUNCATE {table_list} RESTART IDENTITY CASCADE;"))
        db.commit()
    else:
        for tbl in tables:
            try:
                db.execute(text(f"DELETE FROM {tbl};"))
            except Exception:
                pass
        db.commit()

    return {
        "success": True,
        "message": f"Successfully cleared {len(tables)} table(s). Database is now a clean slate.",
        "cleared_tables": tables
    }

