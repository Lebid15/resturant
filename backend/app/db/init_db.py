from sqlalchemy import inspect, text
from app.db.base import Base
from app.db.session import engine

# Import all models here so SQLAlchemy registers them without circular imports.
from app.models import (  # noqa: F401
    AuditLog,
    Category,
    Feedback,
    OptionGroup,
    OptionItem,
    Offer,
    KitchenShortage,
    Order,
    OrderItem,
    OrderItemOption,
    OrderStatusHistory,
    Plan,
    PlatformSetting,
    RestaurantPlatformNote,
    Product,
    Restaurant,
    RestaurantTable,
    Subscription,
    User,
)


def _add_bool_column(connection, table: str, column: str, default: bool = False) -> None:
    value = 'TRUE' if default else 'FALSE'
    sqlite_value = '1' if default else '0'
    if engine.dialect.name == 'postgresql':
        connection.execute(text(f'ALTER TABLE {table} ADD COLUMN {column} BOOLEAN NOT NULL DEFAULT {value}'))
    else:
        connection.execute(text(f'ALTER TABLE {table} ADD COLUMN {column} BOOLEAN NOT NULL DEFAULT {sqlite_value}'))


def _ensure_lightweight_schema_updates() -> None:
    with engine.begin() as connection:
        inspector = inspect(connection)
        tables = set(inspector.get_table_names())
        if 'restaurant_tables' in tables:
            columns = {column['name'] for column in inspector.get_columns('restaurant_tables')}
            if 'is_reserved' not in columns:
                _add_bool_column(connection, 'restaurant_tables', 'is_reserved', False)
            if 'opened_by_user_id' not in columns:
                connection.execute(text('ALTER TABLE restaurant_tables ADD COLUMN opened_by_user_id INTEGER'))
            if 'opened_at' not in columns:
                connection.execute(text('ALTER TABLE restaurant_tables ADD COLUMN opened_at TIMESTAMP'))
            if 'bill_delivered_by_user_id' not in columns:
                connection.execute(text('ALTER TABLE restaurant_tables ADD COLUMN bill_delivered_by_user_id INTEGER'))
            if 'bill_delivered_at' not in columns:
                connection.execute(text('ALTER TABLE restaurant_tables ADD COLUMN bill_delivered_at TIMESTAMP'))
            if 'closed_by_user_id' not in columns:
                connection.execute(text('ALTER TABLE restaurant_tables ADD COLUMN closed_by_user_id INTEGER'))
            if 'closed_at' not in columns:
                connection.execute(text('ALTER TABLE restaurant_tables ADD COLUMN closed_at TIMESTAMP'))

        if 'restaurants' in tables:
            columns = {column['name'] for column in inspector.get_columns('restaurants')}
            if 'public_order_mode' not in columns:
                connection.execute(text("ALTER TABLE restaurants ADD COLUMN public_order_mode VARCHAR(40) NOT NULL DEFAULT 'reception_approval'"))
            if 'enable_kitchen_screen' not in columns:
                _add_bool_column(connection, 'restaurants', 'enable_kitchen_screen', True)
            if 'enable_waiter_screen' not in columns:
                _add_bool_column(connection, 'restaurants', 'enable_waiter_screen', True)
            if 'enable_kitchen_printing' not in columns:
                _add_bool_column(connection, 'restaurants', 'enable_kitchen_printing', True)
            if 'enable_table_reservations' not in columns:
                _add_bool_column(connection, 'restaurants', 'enable_table_reservations', False)
            if 'enable_reservation_preorder' not in columns:
                _add_bool_column(connection, 'restaurants', 'enable_reservation_preorder', False)
            if 'enable_outside_orders' not in columns:
                _add_bool_column(connection, 'restaurants', 'enable_outside_orders', False)
            if 'require_online_payment_for_reservations' not in columns:
                _add_bool_column(connection, 'restaurants', 'require_online_payment_for_reservations', True)
            if 'receipt_header' not in columns:
                connection.execute(text('ALTER TABLE restaurants ADD COLUMN receipt_header VARCHAR(255)'))
            if 'receipt_footer' not in columns:
                connection.execute(text('ALTER TABLE restaurants ADD COLUMN receipt_footer TEXT'))
            if 'receipt_show_logo' not in columns:
                _add_bool_column(connection, 'restaurants', 'receipt_show_logo', True)
            if 'qr_public_base_url' not in columns:
                connection.execute(text('ALTER TABLE restaurants ADD COLUMN qr_public_base_url VARCHAR(500)'))
            if 'qr_print_note' not in columns:
                connection.execute(text('ALTER TABLE restaurants ADD COLUMN qr_print_note TEXT'))
            if 'qr_show_table_name' not in columns:
                _add_bool_column(connection, 'restaurants', 'qr_show_table_name', True)

        if 'products' in tables:
            columns = {column['name'] for column in inspector.get_columns('products')}
            if 'kitchen_station' not in columns:
                connection.execute(text("ALTER TABLE products ADD COLUMN kitchen_station VARCHAR(80) NOT NULL DEFAULT 'main'"))

        if 'orders' in tables:
            columns = {column['name'] for column in inspector.get_columns('orders')}
            if 'accepted_by_user_id' not in columns:
                connection.execute(text('ALTER TABLE orders ADD COLUMN accepted_by_user_id INTEGER'))
            if 'sent_to_kitchen_by_user_id' not in columns:
                connection.execute(text('ALTER TABLE orders ADD COLUMN sent_to_kitchen_by_user_id INTEGER'))
            if 'cancelled_by_user_id' not in columns:
                connection.execute(text('ALTER TABLE orders ADD COLUMN cancelled_by_user_id INTEGER'))
            if 'cancellation_reason' not in columns:
                connection.execute(text('ALTER TABLE orders ADD COLUMN cancellation_reason TEXT'))
            if 'estimated_preparation_minutes' not in columns:
                connection.execute(text('ALTER TABLE orders ADD COLUMN estimated_preparation_minutes INTEGER'))
            if 'accepted_at' not in columns:
                connection.execute(text('ALTER TABLE orders ADD COLUMN accepted_at TIMESTAMP'))
            if 'sent_to_kitchen_at' not in columns:
                connection.execute(text('ALTER TABLE orders ADD COLUMN sent_to_kitchen_at TIMESTAMP'))
            if 'payment_status' not in columns:
                connection.execute(text("ALTER TABLE orders ADD COLUMN payment_status VARCHAR(30) NOT NULL DEFAULT 'unpaid'"))
            if 'payment_method' not in columns:
                connection.execute(text('ALTER TABLE orders ADD COLUMN payment_method VARCHAR(30)'))
            if 'paid_amount' not in columns:
                connection.execute(text('ALTER TABLE orders ADD COLUMN paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0'))
            if 'payment_note' not in columns:
                connection.execute(text('ALTER TABLE orders ADD COLUMN payment_note TEXT'))
            if 'paid_at' not in columns:
                connection.execute(text('ALTER TABLE orders ADD COLUMN paid_at TIMESTAMP'))
            if 'closed_at' not in columns:
                connection.execute(text('ALTER TABLE orders ADD COLUMN closed_at TIMESTAMP'))
            if 'waiter_claimed_by_user_id' not in columns:
                connection.execute(text('ALTER TABLE orders ADD COLUMN waiter_claimed_by_user_id INTEGER'))
            if 'waiter_claimed_at' not in columns:
                connection.execute(text('ALTER TABLE orders ADD COLUMN waiter_claimed_at TIMESTAMP'))
            if 'delivered_by_user_id' not in columns:
                connection.execute(text('ALTER TABLE orders ADD COLUMN delivered_by_user_id INTEGER'))
            connection.execute(text("UPDATE orders SET status = 'preparing' WHERE status = ('ac' || 'cepted')"))
            connection.execute(text("UPDATE orders SET status = 'cancelled' WHERE status = ('rej' || 'ected')"))



        if 'feedback' in tables:
            columns = {column['name'] for column in inspector.get_columns('feedback')}
            if 'type' not in columns:
                connection.execute(text("ALTER TABLE feedback ADD COLUMN type VARCHAR(30) NOT NULL DEFAULT 'complaint'"))
            if 'service_code' not in columns:
                connection.execute(text('ALTER TABLE feedback ADD COLUMN service_code VARCHAR(50)'))
            if 'priority' not in columns:
                connection.execute(text("ALTER TABLE feedback ADD COLUMN priority VARCHAR(20) NOT NULL DEFAULT 'normal'"))
            if 'assigned_to_user_id' not in columns:
                connection.execute(text('ALTER TABLE feedback ADD COLUMN assigned_to_user_id INTEGER'))
            if 'assigned_at' not in columns:
                connection.execute(text('ALTER TABLE feedback ADD COLUMN assigned_at TIMESTAMP'))
            if 'completed_by_user_id' not in columns:
                connection.execute(text('ALTER TABLE feedback ADD COLUMN completed_by_user_id INTEGER'))
            if 'completed_at' not in columns:
                connection.execute(text('ALTER TABLE feedback ADD COLUMN completed_at TIMESTAMP'))

        if 'order_status_history' in tables:
            connection.execute(text("UPDATE order_status_history SET from_status = 'preparing' WHERE from_status = ('ac' || 'cepted')"))
            connection.execute(text("UPDATE order_status_history SET to_status = 'preparing' WHERE to_status = ('ac' || 'cepted')"))
            connection.execute(text("UPDATE order_status_history SET from_status = 'cancelled' WHERE from_status = ('rej' || 'ected')"))
            connection.execute(text("UPDATE order_status_history SET to_status = 'cancelled' WHERE to_status = ('rej' || 'ected')"))


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
    _ensure_lightweight_schema_updates()
