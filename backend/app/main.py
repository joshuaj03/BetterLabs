"""BetterLab FastAPI Application Entrypoint."""

import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.db.session import engine, db_type, SessionLocal, Base
from app.api.api_router import api_router
import app.models  # Ensure all models are registered

logger = logging.getLogger("betterlab")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create tables on startup
    logger.info(f"Initializing database tables on {db_type}...")
    Base.metadata.create_all(bind=engine)

    # Safe migration check for columns on existing tables
    try:
        from sqlalchemy import text
        with engine.begin() as conn:
            if db_type == "sqlite":
                cols_res = [r[1] for r in conn.execute(text("PRAGMA table_info(lab_results)")).fetchall()]
                if cols_res and "technician_name" not in cols_res:
                    conn.execute(text("ALTER TABLE lab_results ADD COLUMN technician_name VARCHAR(100) DEFAULT ''"))
                if cols_res and "printed_departments" not in cols_res:
                    conn.execute(text("ALTER TABLE lab_results ADD COLUMN printed_departments VARCHAR(255) DEFAULT ''"))
                for col, ctype in [
                    ("culture_specimen", "VARCHAR(100) DEFAULT ''"),
                    ("culture_growth", "TEXT DEFAULT ''"),
                    ("culture_colony_count", "VARCHAR(100) DEFAULT ''"),
                    ("culture_organism_1", "VARCHAR(150) DEFAULT ''"),
                    ("culture_organism_2", "VARCHAR(150) DEFAULT ''"),
                    ("culture_organism_3", "VARCHAR(150) DEFAULT ''"),
                ]:
                    if cols_res and col not in cols_res:
                        conn.execute(text(f"ALTER TABLE lab_results ADD COLUMN {col} {ctype}"))
                cols_items = [r[1] for r in conn.execute(text("PRAGMA table_info(lab_result_items)")).fetchall()]
                if cols_items and "is_locked" not in cols_items:
                    conn.execute(text("ALTER TABLE lab_result_items ADD COLUMN is_locked BOOLEAN DEFAULT 0"))
                cols_emp = [r[1] for r in conn.execute(text("PRAGMA table_info(employees)")).fetchall()]
                if cols_emp and "date_of_joining" not in cols_emp:
                    conn.execute(text("ALTER TABLE employees ADD COLUMN date_of_joining VARCHAR(50) DEFAULT ''"))
                cols_set = [r[1] for r in conn.execute(text("PRAGMA table_info(lab_settings)")).fetchall()]
                for col, ctype in [
                    ("telephone", "VARCHAR(100) DEFAULT '0484-2445566'"),
                    ("mobile", "VARCHAR(100) DEFAULT '9447112233'"),
                    ("registration_no", "VARCHAR(100) DEFAULT 'KL/M/1234/2020'"),
                    ("secondary_backup_path", "VARCHAR(255) DEFAULT ''"),
                    ("secondary_backup_enabled", "BOOLEAN DEFAULT 0"),
                    ("retention_daily_days", "INTEGER DEFAULT 30"),
                    ("retention_quarterly_count", "INTEGER DEFAULT 4"),
                    ("retention_auto_prune", "BOOLEAN DEFAULT 1"),
                ]:
                    if cols_set and col not in cols_set:
                        conn.execute(text(f"ALTER TABLE lab_settings ADD COLUMN {col} {ctype}"))
            else:
                conn.execute(text("ALTER TABLE lab_results ADD COLUMN IF NOT EXISTS technician_name VARCHAR(100) DEFAULT ''"))
                conn.execute(text("ALTER TABLE lab_results ADD COLUMN IF NOT EXISTS printed_departments VARCHAR(255) DEFAULT ''"))
                for col, ctype in [
                    ("culture_specimen", "VARCHAR(100) DEFAULT ''"),
                    ("culture_growth", "TEXT DEFAULT ''"),
                    ("culture_colony_count", "VARCHAR(100) DEFAULT ''"),
                    ("culture_organism_1", "VARCHAR(150) DEFAULT ''"),
                    ("culture_organism_2", "VARCHAR(150) DEFAULT ''"),
                    ("culture_organism_3", "VARCHAR(150) DEFAULT ''"),
                ]:
                    conn.execute(text(f"ALTER TABLE lab_results ADD COLUMN IF NOT EXISTS {col} {ctype}"))
                conn.execute(text("ALTER TABLE lab_result_items ADD COLUMN IF NOT EXISTS is_locked BOOLEAN DEFAULT FALSE"))
                conn.execute(text("ALTER TABLE lab_result_items ALTER COLUMN result_value TYPE TEXT"))
                conn.execute(text("ALTER TABLE lab_result_items ALTER COLUMN remarks TYPE TEXT"))
                conn.execute(text("ALTER TABLE lab_result_items ALTER COLUMN unit TYPE VARCHAR(100)"))
                conn.execute(text("ALTER TABLE employees ADD COLUMN IF NOT EXISTS date_of_joining VARCHAR(50) DEFAULT ''"))
                for col, ctype in [
                    ("telephone", "VARCHAR(100) DEFAULT '0484-2445566'"),
                    ("mobile", "VARCHAR(100) DEFAULT '9447112233'"),
                    ("registration_no", "VARCHAR(100) DEFAULT 'KL/M/1234/2020'"),
                    ("secondary_backup_path", "VARCHAR(255) DEFAULT ''"),
                    ("secondary_backup_enabled", "BOOLEAN DEFAULT FALSE"),
                    ("retention_daily_days", "INTEGER DEFAULT 30"),
                    ("retention_quarterly_count", "INTEGER DEFAULT 4"),
                    ("retention_auto_prune", "BOOLEAN DEFAULT TRUE"),
                ]:
                    conn.execute(text(f"ALTER TABLE lab_settings ADD COLUMN IF NOT EXISTS {col} {ctype}"))
    except Exception as e:
        logger.debug(f"Column migration check note: {e}")
    
    yield
    logger.info("BetterLab backend shutting down.")

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Backend API for BetterLab - Medical Laboratory Management System",
    version=settings.VERSION,
    lifespan=lifespan,
)

# Configure safe LAN & local origins (restricting outside internet origins)
cors_origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()] if settings.CORS_ORIGINS else []
cors_origins.extend(["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:8000", "http://127.0.0.1:8000"])

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

# Mount all domain endpoints
app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/api/health")
def health_check():
    """Health check endpoint to verify server status, host, and active DB engine."""
    return {
        "status": "healthy",
        "system": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "database": db_type,
        "db_server": settings.POSTGRES_SERVER if db_type == "postgresql" else "local_sqlite",
        "is_fallback": db_type == "sqlite",
    }
