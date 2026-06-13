from collections import defaultdict
from datetime import datetime, timezone
from decimal import Decimal
from uuid import uuid4
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload
from app.core.enums import ORDER_STATUS_TRANSITIONS, OrderSource, OrderStatus
from app.models.menu import OptionGroup, OptionItem, Product
from app.models.order import Order, OrderItem, OrderItemOption, OrderStatusHistory
from app.models.restaurant import Restaurant, RestaurantTable
from app.models.user import User
from app.schemas.order import PublicOrderCreate, StaffOrderCreate
from app.services.audit import write_audit_log


def effective_product_price(product: Product) -> Decimal:
    return product.discount_price if product.discount_price is not None else product.price


def get_active_table(db: Session, restaurant_id: int, table_number: int) -> RestaurantTable | None:
    return db.scalar(
        select(RestaurantTable).where(
            RestaurantTable.restaurant_id == restaurant_id,
            RestaurantTable.number == table_number,
            RestaurantTable.is_active == True,  # noqa: E712
        )
    )


def generate_order_number(db: Session, restaurant_id: int) -> str:
    for _ in range(20):
        value = uuid4().hex[:8].upper()
        if not db.scalar(select(Order.id).where(Order.restaurant_id == restaurant_id, Order.order_number == value)):
            return value
    raise HTTPException(status_code=500, detail='Could not generate order number')


def validate_table(db: Session, restaurant: Restaurant, table_number: int) -> RestaurantTable | None:
    if table_number < 1 or table_number > restaurant.tables_count:
        raise HTTPException(status_code=400, detail='Invalid table number')
    table = get_active_table(db, restaurant.id, table_number)
    # Compatibility: old installs may have tables_count without rows yet.
    return table


def validate_selected_options(db: Session, product: Product, selected_option_ids: list[int]) -> tuple[list[OptionItem], Decimal]:
    groups = list(
        db.scalars(
            select(OptionGroup)
            .options(selectinload(OptionGroup.items))
            .where(OptionGroup.product_id == product.id, OptionGroup.restaurant_id == product.restaurant_id, OptionGroup.is_active == True)  # noqa: E712
        )
    )
    group_by_id = {group.id: group for group in groups}
    selected_items: list[OptionItem] = []
    selected_by_group: dict[int, list[OptionItem]] = defaultdict(list)

    for option_item_id in selected_option_ids:
        option_item = db.get(OptionItem, option_item_id)
        if not option_item or not option_item.is_active:
            raise HTTPException(status_code=400, detail='Invalid option item')
        group = group_by_id.get(option_item.option_group_id)
        if not group:
            raise HTTPException(status_code=400, detail='Invalid option for product')
        selected_items.append(option_item)
        selected_by_group[group.id].append(option_item)

    for group in groups:
        count = len(selected_by_group[group.id])
        min_required = group.min_select if group.is_required else 0
        if count < min_required:
            raise HTTPException(status_code=400, detail=f'Missing required option group: {group.name_ar}')
        if count > group.max_select:
            raise HTTPException(status_code=400, detail=f'Too many options selected for: {group.name_ar}')
        if group.selection_type == 'single' and count > 1:
            raise HTTPException(status_code=400, detail=f'Only one option allowed for: {group.name_ar}')

    total = sum((item.price_delta for item in selected_items), Decimal('0'))
    return selected_items, total


def create_order(
    db: Session,
    *,
    restaurant: Restaurant,
    payload: PublicOrderCreate | StaffOrderCreate,
    source: OrderSource,
    current_user: User | None = None,
) -> Order:
    table = validate_table(db, restaurant, payload.table_number)
    if table:
        now = datetime.now(timezone.utc)
        if not table.is_reserved:
            table.opened_at = now
            table.opened_by_user_id = current_user.id if current_user else None
        table.is_reserved = True
        table.closed_at = None
        table.closed_by_user_id = None
    order = Order(
        restaurant_id=restaurant.id,
        created_by_user_id=current_user.id if current_user else None,
        order_number=generate_order_number(db, restaurant.id),
        table_number=payload.table_number,
        table_id=table.id if table else None,
        status=OrderStatus.NEW.value,
        source=source.value,
        customer_name=getattr(payload, 'customer_name', None),
        customer_phone=getattr(payload, 'customer_phone', None),
        customer_note=getattr(payload, 'customer_note', None),
        staff_note=getattr(payload, 'staff_note', None),
        subtotal=Decimal('0'),
        service_amount=Decimal('0'),
        tax_amount=Decimal('0'),
        discount_amount=Decimal('0'),
        total=Decimal('0'),
    )
    db.add(order)
    db.flush()

    subtotal = Decimal('0')
    for item in payload.items:
        product = db.scalar(
            select(Product).where(
                Product.id == item.product_id,
                Product.restaurant_id == restaurant.id,
                Product.is_active == True,  # noqa: E712
                Product.is_available == True,  # noqa: E712
            )
        )
        if not product:
            raise HTTPException(status_code=400, detail='Invalid or unavailable product')
        selected_option_ids = [selected.option_item_id for selected in item.options]
        selected_options, option_total = validate_selected_options(db, product, selected_option_ids)
        base_price = effective_product_price(product)
        unit_price = base_price + option_total
        line_total = unit_price * item.quantity
        subtotal += line_total

        order_item = OrderItem(
            order_id=order.id,
            product_id=product.id,
            product_name_snapshot=product.name_ar,
            product_image_snapshot=product.image_url,
            unit_price_snapshot=base_price,
            options_total_snapshot=option_total,
            quantity=item.quantity,
            total_price=line_total,
            note=item.note,
        )
        db.add(order_item)
        db.flush()

        for option_item in selected_options:
            group = db.get(OptionGroup, option_item.option_group_id)
            db.add(
                OrderItemOption(
                    order_item_id=order_item.id,
                    option_item_id=option_item.id,
                    option_group_name_snapshot=group.name_ar if group else 'إضافة',
                    option_name_snapshot=option_item.name_ar,
                    option_price_snapshot=option_item.price_delta,
                )
            )

    order.subtotal = subtotal
    order.total = subtotal + order.service_amount + order.tax_amount - order.discount_amount
    db.add(OrderStatusHistory(order_id=order.id, user_id=current_user.id if current_user else None, from_status=None, to_status=order.status, note='Order created'))
    write_audit_log(db, action='order.created', current_user=current_user, restaurant_id=restaurant.id, entity_type='order', entity_id=order.id, metadata={'source': source.value, 'table_number': order.table_number, 'total': str(order.total)})
    return order


def change_order_status(db: Session, order: Order, status: str, current_user: User, note: str | None = None) -> None:
    if status not in ORDER_STATUS_TRANSITIONS:
        raise HTTPException(status_code=400, detail='Invalid order status')
    allowed = ORDER_STATUS_TRANSITIONS.get(order.status, set())
    if order.status != status and status not in allowed:
        raise HTTPException(status_code=400, detail=f'Cannot change status from {order.status} to {status}')
    old_status = order.status
    if old_status == status:
        # لا نكرر نفس الحركة في سجل الطلبات؛ مثل الضغط على "تم التسليم" أكثر من مرة.
        return
    order.status = status
    now = datetime.now(timezone.utc)
    if status == OrderStatus.PREPARING.value and order.sent_to_kitchen_at is None:
        order.sent_to_kitchen_at = now
    elif status == OrderStatus.READY.value:
        order.prepared_at = now
    elif status == OrderStatus.DELIVERED.value:
        order.delivered_at = now
    elif status == OrderStatus.CANCELLED.value:
        order.cancelled_at = now
    db.add(OrderStatusHistory(order_id=order.id, user_id=current_user.id, from_status=old_status, to_status=status, note=note))
    write_audit_log(db, action='order.status_changed', current_user=current_user, restaurant_id=order.restaurant_id, entity_type='order', entity_id=order.id, metadata={'from': old_status, 'to': status, 'note': note})
