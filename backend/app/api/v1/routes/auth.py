from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.security import create_access_token, get_password_hash, verify_password
from app.db.session import get_db
from app.models.restaurant import Restaurant
from app.models.user import User
from app.schemas.auth import CurrentUserResponse, CurrentUserUpdate, LoginRequest, TokenResponse
from app.services.audit import write_audit_log

router = APIRouter()


@router.post('/login', response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user = db.scalar(select(User).where(User.username == payload.username))
    if not user or not verify_password(payload.password, user.password_hash) or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail='Invalid username or password')
    if user.restaurant_id is not None:
        restaurant = db.get(Restaurant, user.restaurant_id)
        if not restaurant or not restaurant.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Restaurant account is suspended')
    user.last_login_at = datetime.now(timezone.utc)
    token = create_access_token(subject=user.id, extra={'role': user.role, 'restaurant_id': user.restaurant_id})
    write_audit_log(db, action='auth.login', current_user=user, restaurant_id=user.restaurant_id, entity_type='user', entity_id=user.id)
    db.commit()
    return TokenResponse(access_token=token)


@router.get('/me', response_model=CurrentUserResponse)
def me(current_user: User = Depends(get_current_user)) -> CurrentUserResponse:
    return CurrentUserResponse.model_validate(current_user, from_attributes=True)


@router.put('/me', response_model=CurrentUserResponse)
def update_me(payload: CurrentUserUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> CurrentUserResponse:
    data = payload.model_dump(exclude_unset=True)
    new_username = data.get('username')
    if new_username and new_username != current_user.username:
        exists = db.scalar(select(User).where(User.username == new_username, User.id != current_user.id))
        if exists:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail='Username already exists')
        current_user.username = new_username
    for field in ('name', 'email', 'phone'):
        if field in data:
            setattr(current_user, field, data[field])
    if data.get('password'):
        current_user.password_hash = get_password_hash(data['password'])
    write_audit_log(db, action='auth.profile_updated', current_user=current_user, restaurant_id=current_user.restaurant_id, entity_type='user', entity_id=current_user.id, metadata={k: v for k, v in data.items() if k != 'password'})
    db.commit()
    db.refresh(current_user)
    return CurrentUserResponse.model_validate(current_user, from_attributes=True)


@router.post('/logout')
def logout() -> dict[str, str]:
    return {'message': 'Logged out'}
