from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field, field_validator


class CategoryCreate(BaseModel):
    name_ar: str = Field(min_length=1, max_length=180)
    name_en: str | None = None
    image_url: str | None = None
    icon: str | None = None
    sort_order: int = 0
    is_active: bool = True


class CategoryUpdate(BaseModel):
    name_ar: str | None = Field(default=None, min_length=1, max_length=180)
    name_en: str | None = None
    image_url: str | None = None
    icon: str | None = None
    sort_order: int | None = None
    is_active: bool | None = None


class CategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    restaurant_id: int
    name_ar: str
    name_en: str | None
    image_url: str | None
    icon: str | None
    sort_order: int
    is_active: bool
    created_at: datetime
    updated_at: datetime


class ProductCreate(BaseModel):
    category_id: int
    sku: str | None = None
    name_ar: str = Field(min_length=1, max_length=180)
    name_en: str | None = None
    description_ar: str | None = None
    description_en: str | None = None
    image_url: str | None = None
    price: Decimal = Field(ge=0)
    discount_price: Decimal | None = Field(default=None, ge=0)
    calories: int | None = Field(default=None, ge=0)
    preparation_minutes: int | None = Field(default=None, ge=0)
    kitchen_station: str = Field(default='main', max_length=80)
    tags: str | None = None
    allergens: str | None = None
    is_available: bool = True
    is_featured: bool = False
    is_active: bool = True
    sort_order: int = 0

    @field_validator('discount_price')
    @classmethod
    def validate_discount(cls, value: Decimal | None, info):
        if value is not None and info.data.get('price') is not None and value > info.data['price']:
            raise ValueError('discount_price cannot be greater than price')
        return value


class ProductUpdate(BaseModel):
    category_id: int | None = None
    sku: str | None = None
    name_ar: str | None = Field(default=None, min_length=1, max_length=180)
    name_en: str | None = None
    description_ar: str | None = None
    description_en: str | None = None
    image_url: str | None = None
    price: Decimal | None = Field(default=None, ge=0)
    discount_price: Decimal | None = Field(default=None, ge=0)
    calories: int | None = Field(default=None, ge=0)
    preparation_minutes: int | None = Field(default=None, ge=0)
    kitchen_station: str | None = Field(default=None, max_length=80)
    tags: str | None = None
    allergens: str | None = None
    is_available: bool | None = None
    is_featured: bool | None = None
    is_active: bool | None = None
    sort_order: int | None = None


class ProductResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    restaurant_id: int
    category_id: int
    sku: str | None
    name_ar: str
    name_en: str | None
    description_ar: str | None
    description_en: str | None
    image_url: str | None
    price: Decimal
    discount_price: Decimal | None
    calories: int | None
    preparation_minutes: int | None
    kitchen_station: str
    tags: str | None
    allergens: str | None
    is_available: bool
    is_featured: bool
    is_active: bool
    sort_order: int
    created_at: datetime
    updated_at: datetime


class OptionItemCreate(BaseModel):
    name_ar: str = Field(min_length=1, max_length=180)
    name_en: str | None = None
    price_delta: Decimal = Field(default=0, ge=0)
    sort_order: int = 0
    is_active: bool = True


class OptionItemUpdate(BaseModel):
    name_ar: str | None = Field(default=None, min_length=1, max_length=180)
    name_en: str | None = None
    price_delta: Decimal | None = Field(default=None, ge=0)
    sort_order: int | None = None
    is_active: bool | None = None


class OptionItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    option_group_id: int
    name_ar: str
    name_en: str | None
    price_delta: Decimal
    sort_order: int
    is_active: bool


class OptionGroupCreate(BaseModel):
    product_id: int
    name_ar: str = Field(min_length=1, max_length=180)
    name_en: str | None = None
    selection_type: str = 'single'
    is_required: bool = False
    min_select: int = Field(default=0, ge=0)
    max_select: int = Field(default=1, ge=1)
    sort_order: int = 0
    is_active: bool = True
    items: list[OptionItemCreate] = Field(default_factory=list)

    @field_validator('selection_type')
    @classmethod
    def validate_selection_type(cls, value: str) -> str:
        if value not in {'single', 'multiple'}:
            raise ValueError('selection_type must be single or multiple')
        return value


class OptionGroupUpdate(BaseModel):
    name_ar: str | None = Field(default=None, min_length=1, max_length=180)
    name_en: str | None = None
    selection_type: str | None = None
    is_required: bool | None = None
    min_select: int | None = Field(default=None, ge=0)
    max_select: int | None = Field(default=None, ge=1)
    sort_order: int | None = None
    is_active: bool | None = None


class OptionGroupResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    restaurant_id: int
    product_id: int
    name_ar: str
    name_en: str | None
    selection_type: str
    is_required: bool
    min_select: int
    max_select: int
    sort_order: int
    is_active: bool
    items: list[OptionItemResponse] = Field(default_factory=list)
