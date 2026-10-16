"""Pytest configuration and fixtures for BetterLab backend tests."""

import os
import pytest
from dotenv import load_dotenv

# Load backend/.env so PostgreSQL settings are active in tests
env_path = os.path.join(os.path.dirname(__file__), "..", ".env")
load_dotenv(env_path)

from app.db.session import engine, Base
import app.models  # Register all models


@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    """Ensure all database tables exist and sample tests exist before running test suite."""
    Base.metadata.create_all(bind=engine)
    from app.db.session import SessionLocal
    from app.models.department import Department
    from app.api.endpoints.seed import run_seed
    db = SessionLocal()
    try:
        if db.query(Department).count() == 0:
            run_seed(db)
    finally:
        db.close()
    yield
