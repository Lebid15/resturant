from typing import Annotated
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from app.core.permissions import FEEDBACK_ROLES, MANAGEMENT_ROLES, ORDER_ROLES, REPORT_ROLES, RESTAURANT_ROLES, UserRole
from app.core.security import decode_token
from app.db.session import get_db
from app.models.restaurant import Restaurant
from app.models.user import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl='/api/v1/auth/login')


def get_current_user(token: Annotated[str, Depends(oauth2_scheme)], db: Session = Depends(get_db)) -> User:
    payload = decode_token(token)
    if not payload or 'sub' not in payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail='Invalid authentication token')
    try:
        user_id = int(payload['sub'])
    except (TypeError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail='Invalid authentication token')
    user = db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail='Inactive or missing user')
    if user.restaurant_id is not None:
        restaurant = db.get(Restaurant, user.restaurant_id)
        if not restaurant or not restaurant.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Restaurant account is suspended')
    return user


def require_roles(*roles: UserRole):
    def checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in {role.value for role in roles}:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Permission denied')
        return current_user
    return checker


def require_restaurant_user(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role not in {role.value for role in RESTAURANT_ROLES} or current_user.restaurant_id is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Restaurant account required')
    return current_user


def require_restaurant_manager(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role not in {role.value for role in MANAGEMENT_ROLES} or current_user.restaurant_id is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Restaurant manager account required')
    return current_user



def require_order_access(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role not in {role.value for role in ORDER_ROLES} or current_user.restaurant_id is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Order access required')
    return current_user


def require_reports_access(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role not in {role.value for role in REPORT_ROLES} or current_user.restaurant_id is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Reports access required')
    return current_user


def require_feedback_access(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role not in {role.value for role in FEEDBACK_ROLES} or current_user.restaurant_id is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Feedback access required')
    return current_user
