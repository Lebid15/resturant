from datetime import date, datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field


class PlatformMetricResponse(BaseModel):
    restaurants_count: int = 0
    active_restaurants: int = 0
    inactive_restaurants: int = 0
    open_restaurants: int = 0
    closed_restaurants: int = 0
    orders_count: int = 0
    orders_today: int = 0
    active_orders: int = 0
    active_subscriptions: int = 0
    expiring_soon_subscriptions: int = 0
    expired_subscriptions: int = 0
    suspended_subscriptions: int = 0
    trial_restaurants: int = 0
    plans_count: int = 0
    open_notes: int = 0


class PlatformRestaurantOverviewResponse(BaseModel):
    restaurant_id: int
    name: str
    slug: str
    is_active: bool
    is_open: bool
    subscription_status: str
    plan_name_ar: str | None = None
    plan_name_en: str | None = None
    subscription_end_date: date | None = None
    subscription_days_remaining: int | None = None
    orders_today: int = 0
    total_orders: int = 0
    active_orders: int = 0
    products_count: int = 0
    staff_count: int = 0
    tables_count: int = 0
    last_order_at: datetime | None = None
    last_activity_at: datetime | None = None
    last_note: str | None = None
    needs_attention: bool = False
    attention_reason: str | None = None


class PlatformSubscriptionAlertResponse(BaseModel):
    subscription_id: int
    restaurant_id: int
    restaurant_name: str
    plan_name_ar: str | None = None
    plan_name_en: str | None = None
    status: str
    end_date: date
    days_remaining: int
    severity: str


class RestaurantPlatformNoteCreate(BaseModel):
    title: str | None = Field(default=None, max_length=180)
    note: str = Field(min_length=2)
    priority: str = Field(default='normal', pattern=r'^(normal|high|critical)$')
    follow_up_at: datetime | None = None


class RestaurantPlatformNoteUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=180)
    note: str | None = Field(default=None, min_length=2)
    priority: str | None = Field(default=None, pattern=r'^(normal|high|critical)$')
    status: str | None = Field(default=None, pattern=r'^(open|in_progress|resolved|archived)$')
    follow_up_at: datetime | None = None


class RestaurantPlatformNoteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    restaurant_id: int
    created_by_user_id: int | None
    title: str | None
    note: str
    priority: str
    status: str
    follow_up_at: datetime | None
    resolved_at: datetime | None
    created_at: datetime
    updated_at: datetime


class PlatformDashboardResponse(BaseModel):
    metrics: PlatformMetricResponse
    restaurants: list[PlatformRestaurantOverviewResponse]
    subscription_alerts: list[PlatformSubscriptionAlertResponse]
    recent_notes: list[RestaurantPlatformNoteResponse]
    subscriptions_by_status: dict[str, int]


class SubscriptionExtendRequest(BaseModel):
    days: int = Field(default=30, ge=1, le=3650)
    status: str = Field(default='active', pattern=r'^(active|trial|expired|suspended)$')


class PlatformRevenueSummaryResponse(BaseModel):
    active_subscription_value: Decimal = 0
