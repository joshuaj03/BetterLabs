"""User Role and Profile database model for BetterLab.

Supports multi-profile switching (similar to Google/Gmail profile switcher),
custom clinic roles with granular permissions, and optional password protection.
"""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Boolean, DateTime
from app.db.session import Base


class RoleProfile(Base):
    """Clinic user role / profile entity."""

    __tablename__ = "role_profiles"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    code = Column(String(50), unique=True, nullable=False, index=True)
    description = Column(String(255), default="", nullable=False)
    
    requires_password = Column(Boolean, default=False, nullable=False)
    password_hash = Column(String(255), nullable=True)

    can_view_financials = Column(Boolean, default=False, nullable=False)
    can_modify_settings = Column(Boolean, default=False, nullable=False)
    can_manage_backups = Column(Boolean, default=False, nullable=False)
    can_delete_bills = Column(Boolean, default=False, nullable=False)
    
    is_system = Column(Boolean, default=False, nullable=False)
    avatar_color = Column(String(30), default="#0284c7", nullable=False)
    avatar_initials = Column(String(10), default="UR", nullable=False)

    created_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    def __repr__(self) -> str:
        return f"<RoleProfile(id={self.id}, code='{self.code}', name='{self.name}', requires_password={self.requires_password})>"
