"""Activity Monitor / Audit Log API endpoints for BetterLab.

Enables administrators and staff to inspect system actions, who performed what,
when, and what clinical or financial data was affected.
"""

from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.db.session import get_db
from app.models.audit_log import AuditLog
from app.schemas.audit_log import AuditLogOut

router = APIRouter()


@router.get("", response_model=List[AuditLogOut])
def get_audit_logs(
    entity_type: Optional[str] = Query(None, description="Filter by entity type ('Bill', 'Result', 'Doctor')"),
    entity_id: Optional[int] = Query(None, description="Filter by entity ID"),
    action: Optional[str] = Query(None, description="Filter by action ('CREATE', 'UPDATE', 'CANCEL', 'DELETE', 'PRINT')"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
) -> List[AuditLog]:
    """Retrieve immutable audit log records from the system activity monitor."""
    query = db.query(AuditLog)

    if entity_type:
        query = query.filter(AuditLog.entity_type == entity_type)
    if entity_id:
        query = query.filter(AuditLog.entity_id == entity_id)
    if action:
        query = query.filter(AuditLog.action == action)

    return query.order_by(desc(AuditLog.timestamp)).offset(offset).limit(limit).all()
