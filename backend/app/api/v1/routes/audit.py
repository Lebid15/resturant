from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.api.deps import require_restaurant_manager, require_roles
from app.core.permissions import UserRole
from app.db.session import get_db
from app.models.audit import AuditLog
from app.models.user import User
from app.schemas.audit import AuditLogResponse

router = APIRouter()


@router.get('/audit-logs', response_model=list[AuditLogResponse])
def restaurant_audit_logs(
    limit: int = Query(default=200, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_restaurant_manager),
):
    return list(db.scalars(select(AuditLog).where(AuditLog.restaurant_id == current_user.restaurant_id).order_by(AuditLog.id.desc()).limit(limit)))


@router.get('/admin/audit-logs', response_model=list[AuditLogResponse])
def platform_audit_logs(
    restaurant_id: int | None = None,
    limit: int = Query(default=300, ge=1, le=1000),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN)),
):
    stmt = select(AuditLog).order_by(AuditLog.id.desc()).limit(limit)
    if restaurant_id:
        stmt = stmt.where(AuditLog.restaurant_id == restaurant_id)
    return list(db.scalars(stmt))
