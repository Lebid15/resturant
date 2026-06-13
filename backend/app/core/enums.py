from enum import StrEnum


class RestaurantStatus(StrEnum):
    TRIAL = 'trial'
    ACTIVE = 'active'
    PAST_DUE = 'past_due'
    SUSPENDED = 'suspended'
    CANCELLED = 'cancelled'


class OrderStatus(StrEnum):
    NEW = 'new'
    PREPARING = 'preparing'
    READY = 'ready'
    DELIVERED = 'delivered'
    CANCELLED = 'cancelled'


ORDER_STATUS_TRANSITIONS: dict[str, set[str]] = {
    OrderStatus.NEW.value: {OrderStatus.PREPARING.value, OrderStatus.CANCELLED.value},
    OrderStatus.PREPARING.value: {OrderStatus.READY.value, OrderStatus.CANCELLED.value},
    OrderStatus.READY.value: {OrderStatus.DELIVERED.value, OrderStatus.CANCELLED.value},
    OrderStatus.DELIVERED.value: set(),
    OrderStatus.CANCELLED.value: set(),
}

TERMINAL_ORDER_STATUSES = {OrderStatus.DELIVERED.value, OrderStatus.CANCELLED.value}




class PublicOrderMode(StrEnum):
    MENU_ONLY = 'menu_only'
    RECEPTION_APPROVAL = 'reception_approval'
    DIRECT_TO_KITCHEN = 'direct_to_kitchen'


class OrderSource(StrEnum):
    QR_MENU = 'qr_menu'
    STAFF = 'staff'
    CASHIER = 'cashier'


class FeedbackStatus(StrEnum):
    NEW = 'new'
    IN_REVIEW = 'in_review'
    RESOLVED = 'resolved'
    ARCHIVED = 'archived'



class FeedbackType(StrEnum):
    COMPLAINT = 'complaint'
    SERVICE_REQUEST = 'service_request'


class ServiceRequestCode(StrEnum):
    WAITER = 'waiter'
    WATER = 'water'
    NAPKINS = 'napkins'
    CLEANING = 'cleaning'
    BILL = 'bill'
    OTHER = 'other'
