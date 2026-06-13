from __future__ import annotations

from app.core.enums import OrderStatus
from app.models.order import Order
from app.models.restaurant import Restaurant
from app.models.user import User

MANAGEMENT_VIEW_ROLES = {'restaurant_owner', 'restaurant_manager'}
RECEPTION_ROLES = {'orders_staff', 'cashier'}
KITCHEN_ROLES = {'kitchen_staff'}
WAITER_ROLES = {'waiter'}
OPERATION_ROLES = RECEPTION_ROLES | KITCHEN_ROLES | WAITER_ROLES
ORDER_VIEW_ROLES = MANAGEMENT_VIEW_ROLES | OPERATION_ROLES

ORDER_STATUS_SEQUENCE = [
    OrderStatus.NEW.value,
    OrderStatus.PREPARING.value,
    OrderStatus.READY.value,
    OrderStatus.DELIVERED.value,
    OrderStatus.CANCELLED.value,
]

ORDER_STATUS_PRIORITY = {status: index for index, status in enumerate(ORDER_STATUS_SEQUENCE)}


def is_reception_role(role: str | None) -> bool:
    return bool(role and role in RECEPTION_ROLES)


def is_kitchen_role(role: str | None) -> bool:
    return bool(role and role in KITCHEN_ROLES)


def is_waiter_role(role: str | None) -> bool:
    return bool(role and role in WAITER_ROLES)


def role_can_send_to_kitchen(role: str | None) -> bool:
    return is_reception_role(role)


def role_can_view_order(order: Order, user: User) -> bool:
    role = user.role
    if is_kitchen_role(role):
        return bool(
            order.sent_to_kitchen_at
            and order.status in {OrderStatus.NEW.value, OrderStatus.PREPARING.value}
        )
    if is_waiter_role(role):
        return order.status in {OrderStatus.READY.value, OrderStatus.DELIVERED.value}
    if role in MANAGEMENT_VIEW_ROLES or is_reception_role(role):
        return True
    return False


def role_can_transition_order(
    *,
    order: Order,
    user: User,
    target_status: str,
    restaurant: Restaurant | None,
) -> tuple[bool, str | None]:
    role = user.role

    if is_reception_role(role):
        # Reception is the operational control center. It can handle the full lifecycle
        # when the restaurant works manually or when an override is needed.
        return True, None

    if is_kitchen_role(role):
        if not restaurant or not restaurant.enable_kitchen_screen:
            return False, 'Kitchen screen is disabled for this restaurant'
        if not order.sent_to_kitchen_at:
            return False, 'Order was not sent to kitchen'
        if target_status == OrderStatus.PREPARING.value and order.status == OrderStatus.NEW.value:
            return True, None
        if target_status == OrderStatus.READY.value and order.status == OrderStatus.PREPARING.value:
            return True, None
        return False, 'Kitchen staff can only start sent orders or mark preparing orders ready'

    if is_waiter_role(role):
        if not restaurant or not restaurant.enable_waiter_screen:
            return False, 'Waiter screen is disabled for this restaurant'
        if target_status == OrderStatus.DELIVERED.value and order.status == OrderStatus.READY.value:
            return True, None
        return False, 'Waiter can only deliver ready orders'

    return False, 'Order status permission denied'
