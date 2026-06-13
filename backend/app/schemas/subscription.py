from datetime import date, datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field


class PlanCreate(BaseModel):
    name_ar: str = Field(min_length=2, max_length=160)
    name_en: str | None = None
    price: Decimal = Field(default=0, ge=0)
    duration_days: int = Field(default=30, ge=1)
    features: str | None = None
    max_products: int = Field(default=500, ge=1)
    max_staff: int = Field(default=10, ge=1)
    is_active: bool = True


class PlanUpdate(BaseModel):
    name_ar: str | None = None
    name_en: str | None = None
    price: Decimal | None = Field(default=None, ge=0)
    duration_days: int | None = Field(default=None, ge=1)
    features: str | None = None
    max_products: int | None = Field(default=None, ge=1)
    max_staff: int | None = Field(default=None, ge=1)
    is_active: bool | None = None


class PlanResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name_ar: str
    name_en: str | None
    price: Decimal
    duration_days: int
    features: str | None
    max_products: int
    max_staff: int
    is_active: bool
    created_at: datetime
    updated_at: datetime


class SubscriptionCreate(BaseModel):
    restaurant_id: int
    plan_id: int
    start_date: date
    end_date: date
    status: str = 'active'


class SubscriptionUpdate(BaseModel):
    plan_id: int | None = None
    start_date: date | None = None
    end_date: date | None = None
    status: str | None = None


class SubscriptionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    restaurant_id: int
    plan_id: int
    start_date: date
    end_date: date
    status: str
    created_at: datetime
    updated_at: datetime


class RestaurantSubscriptionPlanResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name_ar: str
    name_en: str | None
    price: Decimal
    duration_days: int
    features: str | None
    max_products: int
    max_staff: int
    is_active: bool


class RestaurantSubscriptionStatusResponse(BaseModel):
    subscription_id: int | None = None
    status: str
    start_date: date | None = None
    end_date: date | None = None
    days_remaining: int | None = None
    is_expired: bool = False
    is_expiring_soon: bool = False
    plan: RestaurantSubscriptionPlanResponse | None = None


class SubscriptionRequestCreate(BaseModel):
    request_type: str = Field(pattern=r'^(upgrade|renewal|new_plan)$')
    note: str | None = None
