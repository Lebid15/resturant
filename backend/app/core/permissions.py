from enum import StrEnum


class UserRole(StrEnum):
    PLATFORM_ADMIN = 'platform_admin'
    RESTAURANT_OWNER = 'restaurant_owner'
    RESTAURANT_MANAGER = 'restaurant_manager'
    CASHIER = 'cashier'
    KITCHEN_STAFF = 'kitchen_staff'
    WAITER = 'waiter'
    ORDERS_STAFF = 'orders_staff'  # kept for compatibility with the current frontend


RESTAURANT_ROLES = {
    UserRole.RESTAURANT_OWNER,
    UserRole.RESTAURANT_MANAGER,
    UserRole.CASHIER,
    UserRole.KITCHEN_STAFF,
    UserRole.WAITER,
    UserRole.ORDERS_STAFF,
}

MANAGEMENT_ROLES = {
    UserRole.RESTAURANT_OWNER,
    UserRole.RESTAURANT_MANAGER,
}

ORDER_ROLES = {
    UserRole.RESTAURANT_OWNER,
    UserRole.RESTAURANT_MANAGER,
    UserRole.CASHIER,
    UserRole.KITCHEN_STAFF,
    UserRole.WAITER,
    UserRole.ORDERS_STAFF,
}

STAFF_ROLES = {
    UserRole.RESTAURANT_MANAGER,
    UserRole.CASHIER,
    UserRole.KITCHEN_STAFF,
    UserRole.WAITER,
    UserRole.ORDERS_STAFF,
}


REPORT_ROLES = {
    UserRole.RESTAURANT_OWNER,
    UserRole.RESTAURANT_MANAGER,
}

FEEDBACK_ROLES = {
    UserRole.RESTAURANT_OWNER,
    UserRole.RESTAURANT_MANAGER,
}

MENU_READ_ROLES = RESTAURANT_ROLES
MENU_WRITE_ROLES = MANAGEMENT_ROLES
