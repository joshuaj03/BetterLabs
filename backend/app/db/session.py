import logging
import psycopg2
from psycopg2.extensions import ISOLATION_LEVEL_AUTOCOMMIT
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import settings

logger = logging.getLogger("betterlab.db")
logging.basicConfig(level=logging.INFO)

Base = declarative_base()

def get_engine():
    """Create and return a configured SQLAlchemy engine.
    
    Attempts to connect to PostgreSQL using psycopg2 on the configured server.
    Ensures the target database exists (creates it if missing).
    Falls back gracefully to SQLite during development if PostgreSQL is unreachable.
    """
    pg_url = f"postgresql+psycopg2://{settings.POSTGRES_USER}:{settings.POSTGRES_PASSWORD}@{settings.POSTGRES_SERVER}:{settings.POSTGRES_PORT}/{settings.POSTGRES_DB}"
    
    # Try connecting to Postgres server to ensure database exists
    try:
        conn = psycopg2.connect(
            dbname="postgres",
            user=settings.POSTGRES_USER,
            password=settings.POSTGRES_PASSWORD,
            host=settings.POSTGRES_SERVER,
            port=settings.POSTGRES_PORT,
            connect_timeout=2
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
        # Test connection
        with engine.connect() as test_conn:
            pass
        logger.info(f"Connected to PostgreSQL database: {settings.POSTGRES_DB}")
        return engine, "postgresql"
    except Exception as e:
        logger.warning(f"Could not connect to PostgreSQL ({e}). Using SQLite fallback for immediate testing.")
        sqlite_url = "sqlite:///./betterlab_dev.db"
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
