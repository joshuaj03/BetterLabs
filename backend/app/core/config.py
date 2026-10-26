import os
from pydantic_settings import BaseSettings
from pydantic import ConfigDict
from typing import Optional


class Settings(BaseSettings):
    PROJECT_NAME: str = "BetterLab"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api"
    
    # Database Settings
    POSTGRES_SERVER: str = os.getenv("POSTGRES_SERVER", "localhost")
    POSTGRES_PORT: str = os.getenv("POSTGRES_PORT", "5432")
    POSTGRES_USER: str = os.getenv("POSTGRES_USER", "postgres")
    POSTGRES_PASSWORD: str = os.getenv("POSTGRES_PASSWORD", "postgres")
    POSTGRES_DB: str = os.getenv("POSTGRES_DB", "betterlabs")
    
    # Optional override for direct database URL
    DATABASE_URL: Optional[str] = os.getenv("DATABASE_URL")
    
    # Explicit SQLite dev fallback flag (strictly False by default to prevent silent split-brain in production)
    ENABLE_SQLITE_DEV_FALLBACK: bool = os.getenv("ENABLE_SQLITE_DEV_FALLBACK", "false").lower() in ("true", "1")
    
    # Security & RBAC Passcode for Administrative functions
    ADMIN_PASSCODE: str = os.getenv("ADMIN_PASSCODE", "tdcadmin2026")
    JWT_SECRET: str = os.getenv("JWT_SECRET", "betterlab-clinic-secret-token-key-2026-tdc")
    
    # LAN CORS Configuration
    CORS_ORIGINS: str = os.getenv("CORS_ORIGINS", "")

    model_config = ConfigDict(
        env_file=".env",
        extra="ignore",
    )


settings = Settings()
