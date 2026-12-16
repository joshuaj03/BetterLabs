"""Audit log database model for BetterLab.

Maintains an immutable activity monitor of critical billing and clinical operations,
including bill cancellations, price alterations, deletions, and result revisions.
"""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime
from app.db.session import Base


class AuditLog(Base):
    """Audit log tracking system events, user actions, and modifications.

    Attributes:
        id (int): Primary key.
        entity_type (str): Type of record affected ('Bill', 'Result', 'Doctor', 'Patient').
        entity_id (int): Primary key of the affected entity.
        action (str): Event nature ('CREATE', 'UPDATE', 'CANCEL', 'DELETE', 'PRINT', 'UNLOCK').
        user_name (str): Staff or Admin user account responsible.
        details (str): Human-readable summary of the action.
        old_data (str, optional): JSON string of previous state before modification.
        new_data (str, optional): JSON string of revised state after modification.
        timestamp (datetime): UTC event timestamp.
    """

    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    entity_type = Column(String(50), nullable=False, index=True)
    entity_id = Column(Integer, nullable=False, index=True)
    action = Column(String(50), nullable=False, index=True)
    user_name = Column(String(100), default="Staff", nullable=False)
    details = Column(Text, nullable=False)
    old_data = Column(Text, nullable=True, default="")
    new_data = Column(Text, nullable=True, default="")
    timestamp = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
        index=True,
    )

    def __repr__(self) -> str:
        return f"<AuditLog(id={self.id}, action='{self.action}', entity='{self.entity_type}:{self.entity_id}', user='{self.user_name}')>"
