"""Pytest configuration and fixtures for BetterLab backend tests.

Provides:
- An isolated in-memory SQLite database for all test executions, preventing
  accidental modification or data leakage into development or production databases.
- Automatic seeding of departments and tests in the isolated database.
- FastAPI dependency overrides for `get_db` and administrative authorization.
"""

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

import app.models  # Register all SQLAlchemy models
from app.db.session import Base, get_db
from app.main import app as fastapi_app
from app.core.security import get_current_admin
from app.api.endpoints.seed import run_seed

# In-memory SQLite database isolated completely from development or production
TEST_DATABASE_URL = "sqlite:///:memory:"

test_engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


def override_get_current_admin():
    return True


# Install dependency overrides globally for the test suite
fastapi_app.dependency_overrides[get_db] = override_get_db
fastapi_app.dependency_overrides[get_current_admin] = override_get_current_admin


@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    """Create schema in isolated in-memory test database and seed master tests."""
    Base.metadata.create_all(bind=test_engine)
    db = TestingSessionLocal()
    try:
        run_seed(db)
    finally:
        db.close()
    yield
    Base.metadata.drop_all(bind=test_engine)


@pytest.fixture
def db_session():
    """Provide an isolated database session for a test function."""
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture(scope="module")
def client():
    """Create a TestClient with application lifespan active."""
    with TestClient(fastapi_app) as test_client:
        yield test_client
