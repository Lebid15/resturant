from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_order_access
from app.core.enums import OrderStatus
from app.core.order_flow import KITCHEN_ROLES, MANAGEMENT_VIEW_ROLES, RECEPTION_ROLES
from app.db.session import get_db
from app.models.kitchen import KitchenShortage
from app.models.menu import Product
from app.models.order import Order, OrderItem
from app.models.user import User
from app.realtime.manager import manager
from app.schemas.kitchen import (
    KitchenAllDayItem,
    KitchenShortageCreate,
    KitchenShortageResponse,
    KitchenShortageUpdate,
    KitchenStationSummary,
    KitchenSummaryResponse,
)
from app.services.audit import write_audit_log

router = APIRouter()

STATION_LABELS: dict[str, str] = {
    'main': 'المطبخ الرئيسي',
    'hot': 'الساخن',
    'cold': 'البارد',
    'grill': 'المشاوي',
    'drinks': 'المشروبات',
    'desserts': 'الحلويات',
    'bar': 'البار',
    'prep': 'التحضير',
}
ALLOWED_SHORTAGE_STATUSES = {'open', 'in_progress', 'resolved', 'ignored'}
ALLOWED_SHORTAGE_SEVERITIES = {'normal', 'high', 'critical'}


def normalize_station(value: str | None) -> str:
    station = (value or 'main').strip().lower().replace(' ', '_')[:80]
    return station or 'main'


def station_label(station: str) -> str:
    return STATION_LABELS.get(station, station.replace('_', ' '))


def ensure_kitchen_access(current_user: User) -> None:
    if current_user.role not in (KITCHEN_ROLES | RECEPTION_ROLES | MANAGEMENT_VIEW_ROLES):
        raise HTTPException(status_code=403, detail='Kitchen access required')


def order_base_time(order: Order) -> datetime:
    value = order.sent_to_kitchen_at or order.created_at
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


def is_overdue(order: Order, now: datetime) -> bool:
    if order.status != OrderStatus.PREPARING.value or not order.estimated_preparation_minutes:
        return False
    elapsed = (now - order_base_time(order)).total_seconds() / 60
    return elapsed > order.estimated_preparation_minutes


@router.get('/summary', response_model=KitchenSummaryResponse)
def get_kitchen_summary(db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    ensure_kitchen_access(current_user)
    now = datetime.now(timezone.utc)
    active_statuses = [OrderStatus.NEW.value, OrderStatus.PREPARING.value]
    orders = list(db.scalars(
        select(Order).where(
            Order.restaurant_id == current_user.restaurant_id,
            Order.sent_to_kitchen_at.is_not(None),
            Order.status.in_(active_statuses),
        )
    ))
    order_map = {order.id: order for order in orders}
    if not order_map:
        return KitchenSummaryResponse(
            active_orders_count=0,
            preparing_count=0,
            waiting_count=0,
            overdue_count=0,
            stations=[],
            all_day=[],
        )

    rows = db.execute(
        select(OrderItem, Product)
        .join(Order, Order.id == OrderItem.order_id)
        .outerjoin(Product, Product.id == OrderItem.product_id)
        .where(
            Order.restaurant_id == current_user.restaurant_id,
            Order.id.in_(order_map.keys()),
        )
    ).all()

    station_orders: dict[str, set[int]] = defaultdict(set)
    station_items: dict[str, int] = defaultdict(int)
    station_pieces: dict[str, int] = defaultdict(int)
    station_overdue: dict[str, set[int]] = defaultdict(set)
    all_day: dict[tuple[str, int | None, str], dict[str, object]] = {}

    for order_item, product in rows:
        order = order_map.get(order_item.order_id)
        if not order:
            continue
        station = normalize_station(getattr(product, 'kitchen_station', None))
        station_orders[station].add(order.id)
        station_items[station] += 1
        station_pieces[station] += int(order_item.quantity or 0)
        if is_overdue(order, now):
            station_overdue[station].add(order.id)
        key = (station, order_item.product_id, order_item.product_name_snapshot)
        if key not in all_day:
            all_day[key] = {
                'station': station,
                'product_id': order_item.product_id,
                'name': order_item.product_name_snapshot,
                'quantity': 0,
                'orders': set(),
                'oldest_order_at': order_base_time(order),
            }
        all_day[key]['quantity'] = int(all_day[key]['quantity']) + int(order_item.quantity or 0)
        all_day[key]['orders'].add(order.id)  # type: ignore[union-attr]
        if order_base_time(order) < all_day[key]['oldest_order_at']:  # type: ignore[operator]
            all_day[key]['oldest_order_at'] = order_base_time(order)

    stations = [
        KitchenStationSummary(
            station=station,
            label=station_label(station),
            orders_count=len(station_orders[station]),
            items_count=station_items[station],
            pieces_count=station_pieces[station],
            overdue_count=len(station_overdue[station]),
        )
        for station in sorted(station_orders.keys())
    ]
    all_day_items = [
        KitchenAllDayItem(
            station=data['station'],
            product_id=data['product_id'],
            name=data['name'],
            quantity=data['quantity'],
            orders_count=len(data['orders']),
            oldest_order_at=data['oldest_order_at'],
        )
        for data in all_day.values()
    ]
    all_day_items.sort(key=lambda item: (-item.quantity, item.station, item.name))
    return KitchenSummaryResponse(
        active_orders_count=len(orders),
        preparing_count=sum(1 for order in orders if order.status == OrderStatus.PREPARING.value),
        waiting_count=sum(1 for order in orders if order.status == OrderStatus.NEW.value),
        overdue_count=sum(1 for order in orders if is_overdue(order, now)),
        stations=stations,
        all_day=all_day_items,
    )


@router.get('/shortages', response_model=list[KitchenShortageResponse])
def list_kitchen_shortages(
    status: str | None = Query(default='active'),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_order_access),
):
    ensure_kitchen_access(current_user)
    stmt = select(KitchenShortage).where(KitchenShortage.restaurant_id == current_user.restaurant_id)
    if status and status != 'all':
        if status == 'active':
            stmt = stmt.where(KitchenShortage.status.in_(['open', 'in_progress']))
        else:
            stmt = stmt.where(KitchenShortage.status == status)
    stmt = stmt.order_by(KitchenShortage.status.asc(), KitchenShortage.created_at.desc(), KitchenShortage.id.desc()).limit(300)
    return list(db.scalars(stmt))


@router.post('/shortages', response_model=KitchenShortageResponse)
async def create_kitchen_shortage(payload: KitchenShortageCreate, db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    ensure_kitchen_access(current_user)
    severity = payload.severity if payload.severity in ALLOWED_SHORTAGE_SEVERITIES else 'normal'
    shortage = KitchenShortage(
        restaurant_id=current_user.restaurant_id,
        created_by_user_id=current_user.id,
        item_name=payload.item_name.strip(),
        category=payload.category.strip() if payload.category else None,
        unit=payload.unit.strip() if payload.unit else None,
        current_quantity=payload.current_quantity,
        severity=severity,
        status='open',
        note=payload.note,
    )
    db.add(shortage)
    db.flush()
    write_audit_log(db, action='kitchen_shortage.created', current_user=current_user, entity_type='kitchen_shortage', entity_id=shortage.id, metadata={'item_name': shortage.item_name, 'severity': shortage.severity})
    db.commit()
    db.refresh(shortage)
    await manager.broadcast_to_restaurant(current_user.restaurant_id, {'type': 'kitchen_shortage_created', 'shortage_id': shortage.id, 'severity': shortage.severity})
    return shortage


@router.put('/shortages/{shortage_id}', response_model=KitchenShortageResponse)
async def update_kitchen_shortage(shortage_id: int, payload: KitchenShortageUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    ensure_kitchen_access(current_user)
    shortage = db.get(KitchenShortage, shortage_id)
    if not shortage or shortage.restaurant_id != current_user.restaurant_id:
        raise HTTPException(status_code=404, detail='Kitchen shortage not found')
    data = payload.model_dump(exclude_unset=True)
    if 'severity' in data and data['severity'] not in ALLOWED_SHORTAGE_SEVERITIES:
        data['severity'] = 'normal'
    if 'status' in data:
        if data['status'] not in ALLOWED_SHORTAGE_STATUSES:
            raise HTTPException(status_code=400, detail='Invalid shortage status')
        if data['status'] == 'resolved' and shortage.status != 'resolved':
            shortage.resolved_at = datetime.now(timezone.utc)
            shortage.resolved_by_user_id = current_user.id
    for field, value in data.items():
        if isinstance(value, str) and field in {'item_name', 'category', 'unit'}:
            value = value.strip()
        setattr(shortage, field, value)
    write_audit_log(db, action='kitchen_shortage.updated', current_user=current_user, entity_type='kitchen_shortage', entity_id=shortage.id, metadata=data)
    db.commit()
    db.refresh(shortage)
    await manager.broadcast_to_restaurant(current_user.restaurant_id, {'type': 'kitchen_shortage_updated', 'shortage_id': shortage.id, 'status': shortage.status})
    return shortage
