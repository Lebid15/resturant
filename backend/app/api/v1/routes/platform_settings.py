from pydantic import BaseModel
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.core.config import settings as app_settings
from app.core.permissions import UserRole
from app.db.session import get_db
from app.models.user import User
from app.services.platform_settings import AI_IMAGE_GENERATION_ENABLED, get_bool_setting, set_bool_setting

router = APIRouter()


class PlatformSettingsResponse(BaseModel):
    ai_image_generation_enabled: bool
    ai_image_provider: str = 'openai'
    openai_image_configured: bool


class PlatformSettingsUpdate(BaseModel):
    ai_image_generation_enabled: bool | None = None


def build_settings_response(db: Session) -> PlatformSettingsResponse:
    enabled = get_bool_setting(db, AI_IMAGE_GENERATION_ENABLED, default=app_settings.AI_IMAGE_GENERATION_ENABLED)
    return PlatformSettingsResponse(
        ai_image_generation_enabled=enabled,
        ai_image_provider='openai',
        openai_image_configured=bool(app_settings.OPENAI_API_KEY),
    )


@router.get('/features', response_model=PlatformSettingsResponse)
def read_features(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return build_settings_response(db)


@router.get('/admin/settings', response_model=PlatformSettingsResponse)
def read_platform_settings(db: Session = Depends(get_db), current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN))):
    return build_settings_response(db)


@router.put('/admin/settings', response_model=PlatformSettingsResponse)
def update_platform_settings(payload: PlatformSettingsUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN))):
    if payload.ai_image_generation_enabled is not None:
        set_bool_setting(db, AI_IMAGE_GENERATION_ENABLED, payload.ai_image_generation_enabled)
    return build_settings_response(db)
