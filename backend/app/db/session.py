import logging
import os
from pathlib import Path
import psycopg2
from psycopg2.extensions import ISOLATION_LEVEL_AUTOCOMMIT
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import settings

logger = logging.getLogger("betterlab.db")
logging.basicConfig(level=logging.INFO)

Base = declarative_base()


def get_engine():
    """Create and return a configured SQLAlchemy engine with fail-safe reliability.
    
    1. Respects explicit DATABASE_URL if configured.
    2. Connects to PostgreSQL 14 on the configured host, ensuring database exists.
    3. If PostgreSQL is unreachable:
       - Refuses silent fallback by default in production to prevent split-brain data corruption.
       - Only falls back to SQLite if ENABLE_SQLITE_DEV_FALLBACK=True is explicitly set,
         using a guaranteed absolute path so working directory changes never split database files.
    """
    # 1. Direct explicit DATABASE_URL override
    if settings.DATABASE_URL:
        db_url = settings.DATABASE_URL
        if db_url.startswith("sqlite"):
            engine = create_engine(db_url, connect_args={"check_same_thread": False})
            logger.info("Connected to database via explicit SQLite DATABASE_URL.")
            return engine, "sqlite"
        else:
            engine = create_engine(db_url, pool_pre_ping=True)
            logger.info("Connected to database via explicit PostgreSQL DATABASE_URL.")
            return engine, "postgresql"

    # 2. Standard PostgreSQL Connection
    pg_url = f"postgresql+psycopg2://{settings.POSTGRES_USER}:{settings.POSTGRES_PASSWORD}@{settings.POSTGRES_SERVER}:{settings.POSTGRES_PORT}/{settings.POSTGRES_DB}"
    
    try:
        conn = psycopg2.connect(
            dbname="postgres",
            user=settings.POSTGRES_USER,
            password=settings.POSTGRES_PASSWORD,
            host=settings.POSTGRES_SERVER,
            port=settings.POSTGRES_PORT,
            connect_timeout=3,
        )
        conn.set_isolation_level(ISOLATION_LEVEL_AUTOCOMMIT)
        cursor = conn.cursor()
        cursor.execute("SELECT 1 FROM pg_catalog.pg_database WHERE datname = %s", (settings.POSTGRES_DB,))
        exists = cursor.fetchone()
        if not exists:
            logger.info(f"Database {settings.POSTGRES_DB} does not exist. Creating...")
            from psycopg2 import sql
            cursor.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(settings.POSTGRES_DB)))
            logger.info(f"Database {settings.POSTGRES_DB} created successfully.")
        cursor.close()
        conn.close()
        
        engine = create_engine(pg_url, pool_pre_ping=True)
        with engine.connect() as test_conn:
            pass
        logger.info(f"Connected to PostgreSQL database: {settings.POSTGRES_DB} at {settings.POSTGRES_SERVER}:{settings.POSTGRES_PORT}")
        return engine, "postgresql"
    except Exception as e:
        if not settings.ENABLE_SQLITE_DEV_FALLBACK:
            logger.critical(
                f"FATAL: PostgreSQL 14 at {settings.POSTGRES_SERVER}:{settings.POSTGRES_PORT}/{settings.POSTGRES_DB} is unreachable ({e}). "
                f"Silent SQLite fallback is disabled to prevent clinic split-brain data corruption. Aborting startup."
            )
            raise RuntimeError(
                f"PostgreSQL 14 database is unreachable ({e}). In production, silent SQLite fallback is blocked to "
                f"prevent split-brain data corruption. Please verify the PostgreSQL 14 service is running, or set "
                f"ENABLE_SQLITE_DEV_FALLBACK=true in development."
            ) from e

        # Explicit development fallback with guaranteed absolute path
        root_dir = Path(__file__).resolve().parents[2]
        abs_sqlite_path = root_dir / "betterlab_dev.db"
        sqlite_url = f"sqlite:///{abs_sqlite_path.as_posix()}"
        logger.warning(
            f"DEV NOTICE: PostgreSQL unreachable ({e}). "
            f"Using explicit development SQLite fallback at fixed absolute path: {abs_sqlite_path}"
        )
        engine = create_engine(sqlite_url, connect_args={"check_same_thread": False})
        return engine, "sqlite"


engine, db_type = get_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
