from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field


class PublicOrderItemOptionCreate(BaseModel):
    option_item_id: int


class PublicOrderItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(ge=1, le=99)
    note: str | None = Field(default=None, max_length=1000)
    options: list[PublicOrderItemOptionCreate] = Field(default_factory=list)


class PublicOrderCreate(BaseModel):
    restaurant_slug: str
    table_number: int = Field(ge=1)
    table_token: str | None = Field(default=None, max_length=120)
    customer_name: str | None = None
    customer_phone: str | None = None
    customer_note: str | None = Field(default=None, max_length=1500)
    items: list[PublicOrderItemCreate] = Field(min_length=1)


class StaffOrderCreate(BaseModel):
    table_number: int = Field(ge=1)
    customer_name: str | None = None
    customer_phone: str | None = None
    customer_note: str | None = None
    staff_note: str | None = None
    items: list[PublicOrderItemCreate] = Field(min_length=1)


class OrderStatusUpdate(BaseModel):
    status: str
    note: str | None = None
    estimated_preparation_minutes: int | None = Field(default=None, ge=1, le=240)


class OrderCancelRequest(BaseModel):
    reason: str = Field(min_length=2, max_length=1000)


class OrderReceptionUpdate(BaseModel):
    table_number: int | None = Field(default=None, ge=1)
    customer_note: str | None = Field(default=None, max_length=1500)
    staff_note: str | None = Field(default=None, max_length=1500)


class TableBillPaymentUpdate(BaseModel):
    payment_status: str = Field(pattern='^(unpaid|partial|paid)$')
    payment_method: str | None = Field(default=None, max_length=30)
    paid_amount: Decimal | None = Field(default=None, ge=0)
    note: str | None = Field(default=None, max_length=1000)


class OrderItemOptionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    option_group_name_snapshot: str
    option_name_snapshot: str
    option_price_snapshot: Decimal


class OrderItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int | None
    product_name_snapshot: str
    product_image_snapshot: str | None
    unit_price_snapshot: Decimal
    options_total_snapshot: Decimal
    quantity: int
    total_price: Decimal
    note: str | None
    options: list[OrderItemOptionResponse] = Field(default_factory=list)


class OrderStatusHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int | None
    from_status: str | None
    to_status: str
    note: str | None
    created_at: datetime


class OrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    restaurant_id: int
    created_by_user_id: int | None
    order_number: str
    table_number: int
    table_id: int | None
    status: str
    source: str
    subtotal: Decimal
    service_amount: Decimal
    tax_amount: Decimal
    discount_amount: Decimal
    total: Decimal
    payment_status: str
    payment_method: str | None
    paid_amount: Decimal
    payment_note: str | None
    paid_at: datetime | None
    closed_at: datetime | None
    customer_name: str | None
    customer_phone: str | None
    customer_note: str | None
    staff_note: str | None
    accepted_by_user_id: int | None
    sent_to_kitchen_by_user_id: int | None
    cancelled_by_user_id: int | None
    waiter_claimed_by_user_id: int | None = None
    delivered_by_user_id: int | None = None
    cancellation_reason: str | None
    estimated_preparation_minutes: int | None
    accepted_at: datetime | None
    sent_to_kitchen_at: datetime | None
    prepared_at: datetime | None
    delivered_at: datetime | None
    waiter_claimed_at: datetime | None = None
    cancelled_at: datetime | None
    created_at: datetime
    updated_at: datetime
    items: list[OrderItemResponse] = Field(default_factory=list)


class OrderListQuery(BaseModel):
    status: str | None = None


class TableBillOrderResponse(BaseModel):
    id: int
    order_number: str
    status: str
    total: Decimal
    payment_status: str
    payment_method: str | None
    paid_amount: Decimal
    created_at: datetime
    items: list[OrderItemResponse] = Field(default_factory=list)


class TableBillResponse(BaseModel):
    table_number: int
    orders_count: int
    unpaid_orders_count: int
    total_amount: Decimal
    paid_amount: Decimal
    remaining_amount: Decimal
    payment_status: str
    payment_method: str | None
    last_order_at: datetime | None
    order_ids: list[int]
    orders: list[TableBillOrderResponse] = Field(default_factory=list)
