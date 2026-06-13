from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.api.deps import require_restaurant_manager
from app.core.permissions import STAFF_ROLES, UserRole
from app.core.security import get_password_hash
from app.db.session import get_db
from app.models.restaurant import Restaurant
from app.models.user import User
from app.schemas.user import EmployeeCreate, EmployeeUpdate, UserResponse
from app.services.audit import write_audit_log
from app.services.subscriptions import ensure_staff_limit_available

router = APIRouter()
ALLOWED_EMPLOYEE_ROLES = {role.value for role in STAFF_ROLES}


@router.get('', response_model=list[UserResponse])
def list_employees(db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    return list(db.scalars(select(User).where(User.restaurant_id == current_user.restaurant_id).order_by(User.id.desc())))


@router.post('', response_model=UserResponse)
def create_employee(payload: EmployeeCreate, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    restaurant = db.get(Restaurant, current_user.restaurant_id)
    if not restaurant:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    ensure_staff_limit_available(db, restaurant)
    if payload.role not in ALLOWED_EMPLOYEE_ROLES:
        raise HTTPException(status_code=400, detail='Invalid employee role')
    if db.scalar(select(User).where(User.username == payload.username)):
        raise HTTPException(status_code=400, detail='Username already exists')
    if payload.email and db.scalar(select(User).where(User.email == payload.email)):
        raise HTTPException(status_code=400, detail='Email already exists')
    user = User(
        restaurant_id=current_user.restaurant_id,
        name=payload.name,
        username=payload.username,
        email=payload.email,
        phone=payload.phone,
        password_hash=get_password_hash(payload.password),
        role=payload.role,
        is_active=payload.is_active,
    )
    db.add(user)
    db.flush()
    write_audit_log(db, action='employee.created', current_user=current_user, entity_type='user', entity_id=user.id, metadata={'role': user.role})
    db.commit()
    db.refresh(user)
    return user


@router.put('/{user_id}', response_model=UserResponse)
def update_employee(user_id: int, payload: EmployeeUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    user = db.get(User, user_id)
    if not user or user.restaurant_id != current_user.restaurant_id:
        raise HTTPException(status_code=404, detail='Employee not found')
    if user.role == UserRole.RESTAURANT_OWNER.value and current_user.id != user.id:
        raise HTTPException(status_code=403, detail='Owner account cannot be edited from employees page')
    data = payload.model_dump(exclude_unset=True)
    if 'role' in data and data['role'] not in ALLOWED_EMPLOYEE_ROLES:
        raise HTTPException(status_code=400, detail='Invalid employee role')
    if 'username' in data and data['username'] != user.username:
        if db.scalar(select(User).where(User.username == data['username'])):
            raise HTTPException(status_code=400, detail='Username already exists')
    if 'email' in data and data['email'] and data['email'] != user.email:
        if db.scalar(select(User).where(User.email == data['email'])):
            raise HTTPException(status_code=400, detail='Email already exists')
    if 'password' in data:
        user.password_hash = get_password_hash(data.pop('password'))
    for field, value in data.items():
        setattr(user, field, value)
    write_audit_log(db, action='employee.updated', current_user=current_user, entity_type='user', entity_id=user.id, metadata={k: v for k, v in data.items() if k != 'password'})
    db.commit()
    db.refresh(user)
    return user
