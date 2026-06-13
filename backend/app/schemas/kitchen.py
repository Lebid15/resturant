from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field


class KitchenShortageCreate(BaseModel):
    item_name: str = Field(min_length=1, max_length=180)
    category: str | None = Field(default=None, max_length=120)
    unit: str | None = Field(default=None, max_length=60)
    current_quantity: Decimal | None = Field(default=None, ge=0)
    severity: str = Field(default='normal', max_length=20)
    note: str | None = Field(default=None, max_length=1500)


class KitchenShortageUpdate(BaseModel):
    item_name: str | None = Field(default=None, min_length=1, max_length=180)
    category: str | None = Field(default=None, max_length=120)
    unit: str | None = Field(default=None, max_length=60)
    current_quantity: Decimal | None = Field(default=None, ge=0)
    severity: str | None = Field(default=None, max_length=20)
    status: str | None = Field(default=None, max_length=30)
    note: str | None = Field(default=None, max_length=1500)


class KitchenShortageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    restaurant_id: int
    created_by_user_id: int | None
    resolved_by_user_id: int | None
    item_name: str
    category: str | None
    unit: str | None
    current_quantity: Decimal | None
    severity: str
    status: str
    note: str | None
    resolved_at: datetime | None
    created_at: datetime
    updated_at: datetime


class KitchenAllDayItem(BaseModel):
    station: str
    product_id: int | None = None
    name: str
    quantity: int
    orders_count: int
    oldest_order_at: datetime | None = None


class KitchenStationSummary(BaseModel):
    station: str
    label: str
    orders_count: int
    items_count: int
    pieces_count: int
    overdue_count: int


class KitchenSummaryResponse(BaseModel):
    active_orders_count: int
    preparing_count: int
    waiting_count: int
    overdue_count: int
    stations: list[KitchenStationSummary]
    all_day: list[KitchenAllDayItem]
