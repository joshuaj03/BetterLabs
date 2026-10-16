"""BetterLab FastAPI Application Entrypoint."""

import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.db.session import engine, db_type, SessionLocal, Base
from app.api.api_router import api_router
from app.api.endpoints.seed import run_seed
import app.models  # Ensure all models are registered

logger = logging.getLogger("betterlab")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create tables on startup
    logger.info(f"Initializing database tables on {db_type}...")
    Base.metadata.create_all(bind=engine)

    # Safe migration check for technician_name on lab_results table
    try:
        from sqlalchemy import text
        with engine.begin() as conn:
            if db_type == "sqlite":
                cols = [r[1] for r in conn.execute(text("PRAGMA table_info(lab_results)")).fetchall()]
                if cols and "technician_name" not in cols:
                    conn.execute(text("ALTER TABLE lab_results ADD COLUMN technician_name VARCHAR(100) DEFAULT ''"))
            else:
                conn.execute(text("ALTER TABLE lab_results ADD COLUMN IF NOT EXISTS technician_name VARCHAR(100) DEFAULT ''"))
    except Exception as e:
        logger.debug(f"Column migration check note: {e}")
    
    # Auto-seed if empty
    db = SessionLocal()
    try:
        from app.models.department import Department
        dept_count = db.query(Department).count()
        if dept_count == 0:
            logger.info("Empty database detected. Running initial clinical seed data...")
            run_seed(db)
            logger.info("Clinical seed data loaded successfully.")
    except Exception as e:
        logger.error(f"Error during auto-seed check: {e}")
    finally:
        db.close()
        
    yield
    logger.info("BetterLab backend shutting down.")

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Backend API for BetterLab - Medical Laboratory Management System",
    version=settings.VERSION,
    lifespan=lifespan,
)

# Enable CORS for local web & desktop frontend access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount all domain endpoints
app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/api/health")
def health_check():
    """Health check endpoint to verify server status and active DB engine."""
    return {
        "status": "healthy",
        "system": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "database": db_type,
    }
