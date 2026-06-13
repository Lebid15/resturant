from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field, field_validator

OFFER_TYPES = {'product', 'category', 'combo', 'general'}
DISCOUNT_TYPES = {'percentage', 'fixed', 'new_price'}


class OfferBase(BaseModel):
    title_ar: str | None = Field(default=None, min_length=1, max_length=180)
    title_en: str | None = None
    description_ar: str | None = None
    description_en: str | None = None
    image_url: str | None = None
    type: str | None = 'general'
    discount_type: str | None = 'percentage'
    discount_value: Decimal | None = Field(default=0, ge=0)
    target_product_id: int | None = None
    target_category_id: int | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    show_banner: bool | None = True
    is_active: bool | None = True
    sort_order: int | None = 0

    @field_validator('type')
    @classmethod
    def validate_type(cls, value: str | None) -> str | None:
        if value is not None and value not in OFFER_TYPES:
            raise ValueError('Invalid offer type')
        return value

    @field_validator('discount_type')
    @classmethod
    def validate_discount_type(cls, value: str | None) -> str | None:
        if value is not None and value not in DISCOUNT_TYPES:
            raise ValueError('Invalid discount type')
        return value


class OfferCreate(OfferBase):
    title_ar: str = Field(min_length=1, max_length=180)
    type: str = 'general'
    discount_type: str = 'percentage'
    discount_value: Decimal = Field(default=0, ge=0)
    show_banner: bool = True
    is_active: bool = True
    sort_order: int = 0


class OfferUpdate(OfferBase):
    pass


class OfferResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    restaurant_id: int
    title_ar: str
    title_en: str | None
    description_ar: str | None
    description_en: str | None
    image_url: str | None
    type: str
    discount_type: str
    discount_value: Decimal
    target_product_id: int | None
    target_category_id: int | None
    starts_at: datetime | None
    ends_at: datetime | None
    show_banner: bool
    is_active: bool
    sort_order: int
    created_at: datetime
    updated_at: datetime
