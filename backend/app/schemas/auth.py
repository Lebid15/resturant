from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = 'bearer'


class CurrentUserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    restaurant_id: int | None
    name: str
    username: str
    email: str | None
    phone: str | None
    role: str
    is_active: bool
    last_login_at: datetime | None



class CurrentUserUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    username: str | None = Field(default=None, min_length=3, max_length=80)
    email: str | None = None
    phone: str | None = None
    password: str | None = Field(default=None, min_length=8)
