from datetime import datetime, time, timezone
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import case, select
from sqlalchemy.orm import Session, selectinload
from app.api.deps import require_order_access
from app.core.enums import OrderSource, OrderStatus
from app.core.order_flow import (
    KITCHEN_ROLES,
    RECEPTION_ROLES,
    WAITER_ROLES,
    ORDER_STATUS_PRIORITY,
    role_can_transition_order,
)
from app.db.session import get_db
from app.models.order import Order, OrderItem, OrderStatusHistory
from app.models.restaurant import Restaurant, RestaurantTable
from app.models.user import User
from app.realtime.manager import manager
from app.schemas.order import OrderCancelRequest, OrderReceptionUpdate, OrderResponse, OrderStatusHistoryResponse, OrderStatusUpdate, StaffOrderCreate, TableBillPaymentUpdate, TableBillResponse
from app.services.audit import write_audit_log
from app.services.orders import change_order_status, create_order, validate_table

router = APIRouter()




def ensure_reception_user(current_user: User) -> None:
    if current_user.role not in RECEPTION_ROLES:
        raise HTTPException(status_code=403, detail='Only reception can perform this action')


def ensure_waiter_user(current_user: User) -> None:
    if current_user.role not in WAITER_ROLES:
        raise HTTPException(status_code=403, detail='Only waiter can perform this action')


def ensure_reception_or_waiter_user(current_user: User) -> None:
    if current_user.role not in (RECEPTION_ROLES | WAITER_ROLES):
        raise HTTPException(status_code=403, detail='Only reception or waiter can perform this action')


def mark_order_accepted(db: Session, order: Order, current_user: User, note: str = 'accepted_by_reception') -> None:
    if order.status in {OrderStatus.DELIVERED.value, OrderStatus.CANCELLED.value}:
        raise HTTPException(status_code=400, detail='Completed or cancelled orders cannot be accepted')
    if order.accepted_at:
        return
    order.accepted_at = datetime.now(timezone.utc)
    order.accepted_by_user_id = current_user.id
    db.add(OrderStatusHistory(
        order_id=order.id,
        user_id=current_user.id,
        from_status=order.status,
        to_status=order.status,
        note=note,
    ))
    write_audit_log(
        db,
        action='order.accepted',
        current_user=current_user,
        restaurant_id=order.restaurant_id,
        entity_type='order',
        entity_id=order.id,
        metadata={'order_number': order.order_number, 'table_number': order.table_number},
    )

def _claim_ready_order_for_waiter(db: Session, order: Order, current_user: User) -> None:
    if order.status != OrderStatus.READY.value:
        raise HTTPException(status_code=400, detail='Only ready orders can be claimed by waiter')
    if order.waiter_claimed_by_user_id and order.waiter_claimed_by_user_id != current_user.id:
        raise HTTPException(status_code=409, detail='This ready order is already claimed by another waiter')
    if not order.waiter_claimed_by_user_id:
        order.waiter_claimed_by_user_id = current_user.id
        order.waiter_claimed_at = datetime.now(timezone.utc)
        db.add(OrderStatusHistory(
            order_id=order.id,
            user_id=current_user.id,
            from_status=order.status,
            to_status=order.status,
            note='waiter_claimed_ready_order',
        ))
        write_audit_log(
            db,
            action='order.waiter_claimed',
            current_user=current_user,
            restaurant_id=order.restaurant_id,
            entity_type='order',
            entity_id=order.id,
            metadata={'order_number': order.order_number, 'table_number': order.table_number},
        )


def validate_role_status_permission(db: Session, current_user: User, order: Order, target_status: str) -> None:
    restaurant = db.get(Restaurant, current_user.restaurant_id)
    allowed, reason = role_can_transition_order(order=order, user=current_user, target_status=target_status, restaurant=restaurant)
    if not allowed:
        raise HTTPException(status_code=403, detail=reason or 'Order status permission denied')


def apply_role_visibility(stmt, current_user: User):
    role = current_user.role
    if role in KITCHEN_ROLES:
        # Kitchen sees only orders explicitly sent from reception and still relevant to preparation.
        return stmt.where(
            Order.sent_to_kitchen_at.is_not(None),
            Order.status.in_([OrderStatus.NEW.value, OrderStatus.PREPARING.value]),
        )
    if role in WAITER_ROLES:
        # Waiter sees ready orders to deliver, plus delivered orders for a quick handoff history.
        return stmt.where(Order.status.in_([OrderStatus.READY.value, OrderStatus.DELIVERED.value]))
    return stmt


def load_order(db: Session, order_id: int, restaurant_id: int) -> Order:
    order = db.scalar(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.options))
        .where(Order.id == order_id, Order.restaurant_id == restaurant_id)
    )
    if not order:
        raise HTTPException(status_code=404, detail='Order not found')
    return order


@router.get('', response_model=list[OrderResponse])
def list_orders(
    status: str | None = None,
    table_number: int | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    limit: int = Query(default=200, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_order_access),
):
    stmt = select(Order).options(selectinload(Order.items).selectinload(OrderItem.options)).where(Order.restaurant_id == current_user.restaurant_id)
    stmt = apply_role_visibility(stmt, current_user)
    if status:
        stmt = stmt.where(Order.status == status)
    if table_number:
        stmt = stmt.where(Order.table_number == table_number)
    if date_from:
        stmt = stmt.where(Order.created_at >= date_from)
    if date_to:
        stmt = stmt.where(Order.created_at < date_to)
    status_priority = case(
        *[(Order.status == status, priority) for status, priority in ORDER_STATUS_PRIORITY.items()],
        else_=99,
    )
    stmt = stmt.order_by(status_priority, Order.created_at.asc(), Order.id.asc()).limit(limit)
    return list(db.scalars(stmt))


@router.post('', response_model=OrderResponse)
async def create_staff_order(payload: StaffOrderCreate, db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    restaurant = db.get(Restaurant, current_user.restaurant_id)
    if not restaurant or not restaurant.is_active:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    order = create_order(db, restaurant=restaurant, payload=payload, source=OrderSource.STAFF, current_user=current_user)
    if current_user.role in RECEPTION_ROLES:
        mark_order_accepted(db, order, current_user, note='created_by_staff_accepted')
    db.commit()
    order = load_order(db, order.id, restaurant.id)
    await manager.broadcast_to_restaurant(restaurant.id, {
        'type': 'order_created',
        'order_id': order.id,
        'order_number': order.order_number,
        'table_number': order.table_number,
        'total': str(order.total),
        'source': order.source,
    })
    return order




def _open_bill_orders_stmt(restaurant_id: int, table_number: int | None = None, include_paid: bool = False):
    stmt = (
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.options))
        .where(
            Order.restaurant_id == restaurant_id,
            Order.status != OrderStatus.CANCELLED.value,
        )
    )
    if table_number is not None:
        stmt = stmt.where(Order.table_number == table_number)
    if not include_paid:
        stmt = stmt.where(Order.payment_status != 'paid')
    return stmt.order_by(Order.table_number.asc(), Order.created_at.asc(), Order.id.asc())


def _build_table_bill(table_number: int, rows: list[Order]) -> dict:
    total_amount = sum((order.total or Decimal('0')) for order in rows)
    paid_amount = sum((order.paid_amount or Decimal('0')) for order in rows)
    remaining_amount = max(Decimal('0'), total_amount - paid_amount)
    unpaid_orders_count = len([order for order in rows if order.payment_status != 'paid'])
    methods = sorted({order.payment_method for order in rows if order.payment_method})
    if total_amount <= 0 or remaining_amount <= 0:
        payment_status = 'paid'
    elif paid_amount > 0:
        payment_status = 'partial'
    else:
        payment_status = 'unpaid'
    return {
        'table_number': table_number,
        'orders_count': len(rows),
        'unpaid_orders_count': unpaid_orders_count,
        'total_amount': total_amount,
        'paid_amount': paid_amount,
        'remaining_amount': remaining_amount,
        'payment_status': payment_status,
        'payment_method': 'mixed' if len(methods) > 1 else (methods[0] if methods else None),
        'last_order_at': max((order.created_at for order in rows), default=None),
        'order_ids': [order.id for order in rows],
        'orders': [
            {
                'id': order.id,
                'order_number': order.order_number,
                'status': order.status,
                'total': order.total,
                'payment_status': order.payment_status,
                'payment_method': order.payment_method,
                'paid_amount': order.paid_amount,
                'created_at': order.created_at,
                'items': order.items,
            }
            for order in rows
        ],
    }


@router.get('/table-bills', response_model=list[TableBillResponse])
def list_table_bills(
    include_paid: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_order_access),
):
    ensure_reception_or_waiter_user(current_user)
    rows = list(db.scalars(_open_bill_orders_stmt(current_user.restaurant_id, include_paid=include_paid)))
    grouped: dict[int, list[Order]] = {}
    for order in rows:
        grouped.setdefault(order.table_number, []).append(order)
    bills = [_build_table_bill(table, table_orders) for table, table_orders in grouped.items()]
    return sorted(bills, key=lambda bill: (bill['payment_status'] == 'paid', bill['table_number']))

@router.put('/table-bills/{table_number}/payment', response_model=TableBillResponse)
async def update_table_bill_payment(
    table_number: int,
    payload: TableBillPaymentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_order_access),
):
    ensure_reception_or_waiter_user(current_user)
    orders = list(db.scalars(_open_bill_orders_stmt(current_user.restaurant_id, table_number=table_number, include_paid=False)))
    if not orders:
        raise HTTPException(status_code=404, detail='No open bill for this table')
    now = datetime.now(timezone.utc)
    payment_method = payload.payment_method or None
    note = (payload.note or '').strip() or None

    if payload.payment_status == 'unpaid':
        for order in orders:
            order.payment_status = 'unpaid'
            order.payment_method = None
            order.paid_amount = Decimal('0')
            order.payment_note = note
            order.paid_at = None
            order.closed_at = None
    elif payload.payment_status == 'paid':
        for order in orders:
            order.payment_status = 'paid'
            order.payment_method = payment_method
            order.paid_amount = order.total or Decimal('0')
            order.payment_note = note
            order.paid_at = now
            order.closed_at = now
    else:
        remaining_payment = payload.paid_amount if payload.paid_amount is not None else Decimal('0')
        if remaining_payment <= 0:
            raise HTTPException(status_code=400, detail='Paid amount is required for partial payments')
        for order in orders:
            order_total = order.total or Decimal('0')
            applied = min(order_total, remaining_payment)
            order.paid_amount = applied
            order.payment_method = payment_method
            order.payment_note = note
            order.paid_at = now if applied > 0 else None
            order.closed_at = now if applied >= order_total else None
            order.payment_status = 'paid' if applied >= order_total else ('partial' if applied > 0 else 'unpaid')
            remaining_payment = max(Decimal('0'), remaining_payment - applied)

    db.add(OrderStatusHistory(
        order_id=orders[0].id,
        user_id=current_user.id,
        from_status=orders[0].status,
        to_status=orders[0].status,
        note=f'table_bill_payment:{payload.payment_status}:{payment_method or "none"}',
    ))
    write_audit_log(
        db,
        action='table_bill.payment_updated',
        current_user=current_user,
        restaurant_id=current_user.restaurant_id,
        entity_type='table_bill',
        entity_id=table_number,
        metadata={
            'table_number': table_number,
            'order_ids': [order.id for order in orders],
            'payment_status': payload.payment_status,
            'payment_method': payment_method,
            'paid_amount': str(payload.paid_amount) if payload.paid_amount is not None else None,
            'note': note,
        },
    )
    db.commit()
    await manager.broadcast_to_restaurant(current_user.restaurant_id, {
        'type': 'table_bill_payment_updated',
        'table_number': table_number,
        'payment_status': payload.payment_status,
    })
    updated_orders = list(db.scalars(_open_bill_orders_stmt(current_user.restaurant_id, table_number=table_number, include_paid=True)))
    # Return only the orders involved in the bill update, so a fully paid table can still render immediately.
    involved_ids = {order.id for order in orders}
    return _build_table_bill(table_number, [order for order in updated_orders if order.id in involved_ids])


@router.post('/table-bills/{table_number}/deliver', response_model=TableBillResponse)
async def deliver_table_bill(
    table_number: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_order_access),
):
    ensure_reception_or_waiter_user(current_user)
    table = db.scalar(select(RestaurantTable).where(RestaurantTable.restaurant_id == current_user.restaurant_id, RestaurantTable.number == table_number, RestaurantTable.is_active == True))  # noqa: E712
    if table:
        table.is_reserved = True
        table.bill_delivered_by_user_id = current_user.id
        table.bill_delivered_at = datetime.now(timezone.utc)
    orders = list(db.scalars(_open_bill_orders_stmt(current_user.restaurant_id, table_number=table_number, include_paid=True)))
    if not orders:
        raise HTTPException(status_code=404, detail='No bill for this table')
    write_audit_log(
        db,
        action='table_bill.delivered_to_customer',
        current_user=current_user,
        restaurant_id=current_user.restaurant_id,
        entity_type='table_bill',
        entity_id=table_number,
        metadata={'table_number': table_number, 'order_ids': [order.id for order in orders]},
    )
    db.commit()
    await manager.broadcast_to_restaurant(current_user.restaurant_id, {'type': 'table_bill_delivered', 'table_number': table_number})
    return _build_table_bill(table_number, orders)


@router.post('/table-bills/{table_number}/close-table')
async def close_table_from_bill(
    table_number: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_order_access),
):
    ensure_reception_or_waiter_user(current_user)
    open_orders = list(db.scalars(_open_bill_orders_stmt(current_user.restaurant_id, table_number=table_number, include_paid=False)))
    if open_orders:
        bill = _build_table_bill(table_number, open_orders)
        if bill['remaining_amount'] > 0:
            raise HTTPException(status_code=400, detail='Table bill must be paid before closing the table')
    table = db.scalar(select(RestaurantTable).where(RestaurantTable.restaurant_id == current_user.restaurant_id, RestaurantTable.number == table_number, RestaurantTable.is_active == True))  # noqa: E712
    if not table:
        raise HTTPException(status_code=404, detail='Table not found')
    table.is_reserved = False
    table.closed_by_user_id = current_user.id
    table.closed_at = datetime.now(timezone.utc)
    write_audit_log(
        db,
        action='table.closed',
        current_user=current_user,
        restaurant_id=current_user.restaurant_id,
        entity_type='restaurant_table',
        entity_id=table.id,
        metadata={'table_number': table.number},
    )
    db.commit()
    await manager.broadcast_to_restaurant(current_user.restaurant_id, {'type': 'table_closed', 'table_number': table_number})
    return {'message': 'Table closed', 'table_number': table_number}


@router.post('/{order_id}/claim-delivery', response_model=OrderResponse)
async def claim_order_for_delivery(order_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    ensure_waiter_user(current_user)
    order = load_order(db, order_id, current_user.restaurant_id)
    _claim_ready_order_for_waiter(db, order, current_user)
    db.commit()
    db.refresh(order)
    await manager.broadcast_to_restaurant(current_user.restaurant_id, {
        'type': 'order_waiter_claimed',
        'order_id': order.id,
        'order_number': order.order_number,
        'waiter_user_id': current_user.id,
    })
    return load_order(db, order.id, current_user.restaurant_id)


@router.post('/{order_id}/deliver', response_model=OrderResponse)
async def deliver_waiter_order(order_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    ensure_waiter_user(current_user)
    order = load_order(db, order_id, current_user.restaurant_id)
    _claim_ready_order_for_waiter(db, order, current_user)
    order.delivered_by_user_id = current_user.id
    change_order_status(db, order, OrderStatus.DELIVERED.value, current_user, 'delivered_by_waiter')
    db.commit()
    db.refresh(order)
    await manager.broadcast_to_restaurant(current_user.restaurant_id, {'type': 'order_status_updated', 'order_id': order.id, 'status': order.status})
    return load_order(db, order.id, current_user.restaurant_id)


@router.get('/{order_id}', response_model=OrderResponse)
def get_order(order_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    return load_order(db, order_id, current_user.restaurant_id)


@router.get('/{order_id}/history', response_model=list[OrderStatusHistoryResponse])
def get_order_history(order_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    order = load_order(db, order_id, current_user.restaurant_id)
    return list(db.scalars(select(OrderStatusHistory).where(OrderStatusHistory.order_id == order.id).order_by(OrderStatusHistory.id)))



@router.post('/{order_id}/accept', response_model=OrderResponse)
async def accept_order(order_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    ensure_reception_user(current_user)
    order = load_order(db, order_id, current_user.restaurant_id)
    mark_order_accepted(db, order, current_user)
    db.commit()
    db.refresh(order)
    await manager.broadcast_to_restaurant(current_user.restaurant_id, {
        'type': 'order_accepted',
        'order_id': order.id,
        'order_number': order.order_number,
    })
    return load_order(db, order.id, current_user.restaurant_id)


@router.put('/{order_id}/reception', response_model=OrderResponse)
async def update_order_reception_details(order_id: int, payload: OrderReceptionUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    ensure_reception_user(current_user)
    order = load_order(db, order_id, current_user.restaurant_id)
    if order.status != OrderStatus.NEW.value or order.sent_to_kitchen_at:
        raise HTTPException(status_code=400, detail='Only new orders can be edited before sending to kitchen')
    changes: dict[str, object] = {}
    restaurant = db.get(Restaurant, current_user.restaurant_id)
    if not restaurant:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    if payload.table_number is not None and payload.table_number != order.table_number:
        table = validate_table(db, restaurant, payload.table_number)
        changes['table_number'] = {'from': order.table_number, 'to': payload.table_number}
        order.table_number = payload.table_number
        order.table_id = table.id if table else None
    if payload.customer_note is not None and payload.customer_note != order.customer_note:
        changes['customer_note'] = True
        order.customer_note = payload.customer_note
    if payload.staff_note is not None and payload.staff_note != order.staff_note:
        changes['staff_note'] = True
        order.staff_note = payload.staff_note
    if changes:
        db.add(OrderStatusHistory(
            order_id=order.id,
            user_id=current_user.id,
            from_status=order.status,
            to_status=order.status,
            note='reception_updated',
        ))
        write_audit_log(
            db,
            action='order.reception_updated',
            current_user=current_user,
            restaurant_id=order.restaurant_id,
            entity_type='order',
            entity_id=order.id,
            metadata=changes,
        )
    db.commit()
    db.refresh(order)
    await manager.broadcast_to_restaurant(current_user.restaurant_id, {
        'type': 'order_reception_updated',
        'order_id': order.id,
        'order_number': order.order_number,
    })
    return load_order(db, order.id, current_user.restaurant_id)


@router.put('/{order_id}/cancel', response_model=OrderResponse)
async def cancel_order(order_id: int, payload: OrderCancelRequest, db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    ensure_reception_user(current_user)
    order = load_order(db, order_id, current_user.restaurant_id)
    if order.status in {OrderStatus.DELIVERED.value, OrderStatus.CANCELLED.value}:
        raise HTTPException(status_code=400, detail='This order cannot be cancelled')
    reason = payload.reason.strip()
    if len(reason) < 2:
        raise HTTPException(status_code=400, detail='Cancellation reason is required')
    order.cancellation_reason = reason
    order.cancelled_by_user_id = current_user.id
    change_order_status(db, order, OrderStatus.CANCELLED.value, current_user, reason)
    db.commit()
    db.refresh(order)
    await manager.broadcast_to_restaurant(current_user.restaurant_id, {
        'type': 'order_cancelled',
        'order_id': order.id,
        'order_number': order.order_number,
        'reason': reason,
    })
    return load_order(db, order.id, current_user.restaurant_id)


@router.post('/{order_id}/send-to-kitchen', response_model=OrderResponse)
async def send_order_to_kitchen(order_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    ensure_reception_user(current_user)
    order = load_order(db, order_id, current_user.restaurant_id)
    if order.status != OrderStatus.NEW.value:
        raise HTTPException(status_code=400, detail='Only new orders can be sent to kitchen')
    if not order.accepted_at:
        mark_order_accepted(db, order, current_user, note='accepted_before_send_to_kitchen')
    if not order.sent_to_kitchen_at:
        order.sent_to_kitchen_at = datetime.now(timezone.utc)
        order.sent_to_kitchen_by_user_id = current_user.id
        db.add(OrderStatusHistory(
            order_id=order.id,
            user_id=current_user.id,
            from_status=order.status,
            to_status=order.status,
            note='sent_to_kitchen',
        ))
        write_audit_log(
            db,
            action='order.sent_to_kitchen',
            current_user=current_user,
            restaurant_id=order.restaurant_id,
            entity_type='order',
            entity_id=order.id,
            metadata={'order_number': order.order_number, 'table_number': order.table_number},
        )
    db.commit()
    db.refresh(order)
    await manager.broadcast_to_restaurant(current_user.restaurant_id, {
        'type': 'order_sent_to_kitchen',
        'order_id': order.id,
        'status': order.status,
    })
    return load_order(db, order.id, current_user.restaurant_id)


@router.put('/{order_id}/status', response_model=OrderResponse)
async def update_order_status(order_id: int, payload: OrderStatusUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    order = load_order(db, order_id, current_user.restaurant_id)
    validate_role_status_permission(db, current_user, order, payload.status)
    if current_user.role in WAITER_ROLES and payload.status == OrderStatus.DELIVERED.value:
        _claim_ready_order_for_waiter(db, order, current_user)
        order.delivered_by_user_id = current_user.id
        if not payload.note:
            payload.note = 'waiter_direct_delivery'
    if payload.estimated_preparation_minutes is not None:
        order.estimated_preparation_minutes = payload.estimated_preparation_minutes
    change_order_status(db, order, payload.status, current_user, payload.note)
    db.commit()
    db.refresh(order)
    await manager.broadcast_to_restaurant(current_user.restaurant_id, {'type': 'order_status_updated', 'order_id': order.id, 'status': order.status})
    return load_order(db, order.id, current_user.restaurant_id)
