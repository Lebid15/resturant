from datetime import datetime
from pydantic import BaseModel, ConfigDict


class AuditLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    restaurant_id: int | None
    user_id: int | None
    action: str
    entity_type: str | None
    entity_id: str | None
    metadata_json: str | None
    created_at: datetime
    updated_at: datetime
