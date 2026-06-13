import json
from typing import Any
from sqlalchemy.orm import Session
from app.models.audit import AuditLog
from app.models.user import User


def write_audit_log(
    db: Session,
    *,
    action: str,
    current_user: User | None = None,
    restaurant_id: int | None = None,
    entity_type: str | None = None,
    entity_id: str | int | None = None,
    metadata: dict[str, Any] | None = None,
) -> AuditLog:
    log = AuditLog(
        restaurant_id=restaurant_id if restaurant_id is not None else (current_user.restaurant_id if current_user else None),
        user_id=current_user.id if current_user else None,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        metadata_json=json.dumps(metadata or {}, ensure_ascii=False),
    )
    db.add(log)
    return log
