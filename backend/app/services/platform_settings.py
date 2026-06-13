from sqlalchemy.orm import Session
from app.models.platform import PlatformSetting

AI_IMAGE_GENERATION_ENABLED = 'ai_image_generation_enabled'


def _bool_to_value(value: bool) -> str:
    return 'true' if value else 'false'


def _value_to_bool(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    return str(value).strip().lower() in {'1', 'true', 'yes', 'on', 'enabled'}


def get_setting(db: Session, key: str) -> PlatformSetting | None:
    return db.query(PlatformSetting).filter(PlatformSetting.key == key).first()


def get_bool_setting(db: Session, key: str, default: bool = False) -> bool:
    row = get_setting(db, key)
    if not row:
        return default
    return _value_to_bool(row.value, default)


def set_bool_setting(db: Session, key: str, value: bool) -> PlatformSetting:
    row = get_setting(db, key)
    if not row:
        row = PlatformSetting(key=key, value=_bool_to_value(value))
        db.add(row)
    else:
        row.value = _bool_to_value(value)
    db.commit()
    db.refresh(row)
    return row
