"""Pydantic schema for Activity Monitor / Audit Log records."""

from typing import Optional
from datetime import datetime
from pydantic import BaseModel, ConfigDict


class AuditLogOut(BaseModel):
    """Schema for audit log record representation."""
    id: int
    entity_type: str
    entity_id: int
    action: str
    user_name: str
    details: str
    old_data: Optional[str] = ""
    new_data: Optional[str] = ""
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True)
