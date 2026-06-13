from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file='.env', env_file_encoding='utf-8', extra='ignore')

    PROJECT_NAME: str = 'Smart Menu Platform'
    ENVIRONMENT: str = 'development'
    DATABASE_URL: str = 'sqlite:///./smart_menu.sqlite3'
    SECRET_KEY: str = 'CHANGE_ME'
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    BACKEND_CORS_ORIGINS: str = Field(default='http://localhost:3000')
    OPENAI_API_KEY: str | None = None
    AI_IMAGE_GENERATION_ENABLED: bool = False
    OPENAI_IMAGE_MODEL: str = 'gpt-image-1'
    OPENAI_IMAGE_SIZE: str = '1024x1024'

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.BACKEND_CORS_ORIGINS.split(',') if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
