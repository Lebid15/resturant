from datetime import datetime, timezone
from uuid import uuid4
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.api.deps import require_restaurant_manager, require_restaurant_user
from app.core.order_flow import RECEPTION_ROLES, WAITER_ROLES
from app.db.session import get_db
from app.models.restaurant import Restaurant, RestaurantTable
from app.models.user import User
from app.schemas.restaurant import RestaurantTableCreate, RestaurantTableResponse, RestaurantTableUpdate
from app.services.audit import write_audit_log
from app.services.tables import ensure_restaurant_tables

router = APIRouter()


def ensure_table(db: Session, table_id: int, restaurant_id: int) -> RestaurantTable:
    table = db.get(RestaurantTable, table_id)
    if not table or table.restaurant_id != restaurant_id:
        raise HTTPException(status_code=404, detail='Table not found')
    return table


@router.get('/tables', response_model=list[RestaurantTableResponse])
def list_tables(db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_user)):
    restaurant = db.get(Restaurant, current_user.restaurant_id)
    if restaurant:
        ensure_restaurant_tables(db, restaurant.id, restaurant.tables_count)
        db.commit()
    return list(
        db.scalars(
            select(RestaurantTable)
            .where(RestaurantTable.restaurant_id == current_user.restaurant_id)
            .order_by(RestaurantTable.number)
        )
    )


@router.post('/tables', response_model=RestaurantTableResponse)
def create_table(payload: RestaurantTableCreate, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    if db.scalar(select(RestaurantTable).where(RestaurantTable.restaurant_id == current_user.restaurant_id, RestaurantTable.number == payload.number)):
        raise HTTPException(status_code=400, detail='Table number already exists')
    table = RestaurantTable(restaurant_id=current_user.restaurant_id, qr_token=uuid4().hex, **payload.model_dump())
    db.add(table)
    restaurant = db.get(Restaurant, current_user.restaurant_id)
    if restaurant and payload.number > restaurant.tables_count:
        restaurant.tables_count = payload.number
    db.flush()
    write_audit_log(db, action='table.created', current_user=current_user, entity_type='restaurant_table', entity_id=table.id)
    db.commit()
    db.refresh(table)
    return table


@router.put('/tables/{table_id}', response_model=RestaurantTableResponse)
def update_table(table_id: int, payload: RestaurantTableUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    table = ensure_table(db, table_id, current_user.restaurant_id)
    data = payload.model_dump(exclude_unset=True)
    if 'number' in data and data['number'] != table.number:
        if db.scalar(select(RestaurantTable).where(RestaurantTable.restaurant_id == current_user.restaurant_id, RestaurantTable.number == data['number'])):
            raise HTTPException(status_code=400, detail='Table number already exists')
    for field, value in data.items():
        setattr(table, field, value)
    write_audit_log(db, action='table.updated', current_user=current_user, entity_type='restaurant_table', entity_id=table.id, metadata=data)
    db.commit()
    db.refresh(table)
    return table


@router.post('/tables/{table_id}/regenerate-qr', response_model=RestaurantTableResponse)
def regenerate_qr(table_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    table = ensure_table(db, table_id, current_user.restaurant_id)
    table.qr_token = uuid4().hex
    write_audit_log(db, action='table.qr_regenerated', current_user=current_user, entity_type='restaurant_table', entity_id=table.id)
    db.commit()
    db.refresh(table)
    return table


@router.delete('/tables/{table_id}')
def deactivate_table(table_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    table = ensure_table(db, table_id, current_user.restaurant_id)
    table.is_active = False
    write_audit_log(db, action='table.deactivated', current_user=current_user, entity_type='restaurant_table', entity_id=table.id)
    db.commit()
    return {'message': 'Table deactivated'}



def ensure_waiter_or_reception(current_user: User) -> None:
    if current_user.role not in (RECEPTION_ROLES | WAITER_ROLES):
        raise HTTPException(status_code=403, detail='Only waiter or reception can change table lifecycle')


@router.post('/tables/{table_id}/open', response_model=RestaurantTableResponse)
def open_table(table_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_user)):
    ensure_waiter_or_reception(current_user)
    table = ensure_table(db, table_id, current_user.restaurant_id)
    table.is_reserved = True
    table.opened_by_user_id = current_user.id
    table.opened_at = datetime.now(timezone.utc)
    table.closed_at = None
    table.closed_by_user_id = None
    write_audit_log(db, action='table.opened', current_user=current_user, entity_type='restaurant_table', entity_id=table.id, metadata={'table_number': table.number})
    db.commit()
    db.refresh(table)
    return table


@router.post('/tables/{table_id}/close', response_model=RestaurantTableResponse)
def close_table(table_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_user)):
    ensure_waiter_or_reception(current_user)
    table = ensure_table(db, table_id, current_user.restaurant_id)
    table.is_reserved = False
    table.closed_by_user_id = current_user.id
    table.closed_at = datetime.now(timezone.utc)
    write_audit_log(db, action='table.closed', current_user=current_user, entity_type='restaurant_table', entity_id=table.id, metadata={'table_number': table.number})
    db.commit()
    db.refresh(table)
    return table
