from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, field_validator


class RestaurantBase(BaseModel):
    name: str = Field(min_length=2, max_length=180)
    slug: str = Field(min_length=2, max_length=120, pattern=r'^[a-zA-Z0-9_-]+$')
    logo_url: str | None = None
    cover_image_url: str | None = None
    phone: str | None = None
    whatsapp: str | None = None
    address: str | None = None
    city: str | None = None
    country: str | None = None
    description: str | None = None
    primary_color: str = '#d4a853'
    secondary_color: str = '#111827'
    default_locale: str = 'ar'
    timezone: str = 'Asia/Damascus'
    theme_mode: str = 'system'
    currency: str = 'SYP'
    is_open: bool = True
    allow_public_orders: bool = True
    public_order_mode: str = 'reception_approval'
    require_staff_acceptance: bool = True
    enable_kitchen_screen: bool = True
    enable_waiter_screen: bool = True
    enable_kitchen_printing: bool = True
    enable_table_reservations: bool = False
    enable_reservation_preorder: bool = False
    enable_outside_orders: bool = False
    require_online_payment_for_reservations: bool = True
    receipt_header: str | None = None
    receipt_footer: str | None = None
    receipt_show_logo: bool = True
    qr_public_base_url: str | None = None
    qr_print_note: str | None = None
    qr_show_table_name: bool = True
    tables_count: int = Field(default=1, ge=1, le=500)

    @field_validator('default_locale')
    @classmethod
    def validate_locale(cls, value: str) -> str:
        if value not in {'ar', 'en'}:
            raise ValueError('default_locale must be ar or en')
        return value

    @field_validator('theme_mode')
    @classmethod
    def validate_theme(cls, value: str) -> str:
        if value not in {'light', 'dark', 'system'}:
            raise ValueError('theme_mode must be light, dark, or system')
        return value

    @field_validator('public_order_mode')
    @classmethod
    def validate_public_order_mode(cls, value: str) -> str:
        if value not in {'menu_only', 'reception_approval', 'direct_to_kitchen'}:
            raise ValueError('public_order_mode must be menu_only, reception_approval, or direct_to_kitchen')
        return value


class RestaurantCreate(RestaurantBase):
    owner_name: str | None = None
    owner_username: str | None = None
    owner_password: str | None = Field(default=None, min_length=8)


class RestaurantUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=180)
    slug: str | None = Field(default=None, min_length=2, max_length=120, pattern=r'^[a-zA-Z0-9_-]+$')
    logo_url: str | None = None
    cover_image_url: str | None = None
    phone: str | None = None
    whatsapp: str | None = None
    address: str | None = None
    city: str | None = None
    country: str | None = None
    description: str | None = None
    primary_color: str | None = None
    secondary_color: str | None = None
    default_locale: str | None = None
    timezone: str | None = None
    theme_mode: str | None = None
    currency: str | None = None
    is_active: bool | None = None
    is_open: bool | None = None
    allow_public_orders: bool | None = None
    public_order_mode: str | None = None
    require_staff_acceptance: bool | None = None
    enable_kitchen_screen: bool | None = None
    enable_waiter_screen: bool | None = None
    enable_kitchen_printing: bool | None = None
    enable_table_reservations: bool | None = None
    enable_reservation_preorder: bool | None = None
    enable_outside_orders: bool | None = None
    require_online_payment_for_reservations: bool | None = None
    receipt_header: str | None = None
    receipt_footer: str | None = None
    receipt_show_logo: bool | None = None
    qr_public_base_url: str | None = None
    qr_print_note: str | None = None
    qr_show_table_name: bool | None = None
    tables_count: int | None = Field(default=None, ge=1, le=500)
    subscription_status: str | None = None


class RestaurantResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    logo_url: str | None
    cover_image_url: str | None
    phone: str | None
    whatsapp: str | None
    address: str | None
    city: str | None
    country: str | None
    description: str | None
    primary_color: str
    secondary_color: str
    default_locale: str
    timezone: str
    theme_mode: str
    currency: str
    is_active: bool
    is_open: bool
    allow_public_orders: bool
    public_order_mode: str
    require_staff_acceptance: bool
    enable_kitchen_screen: bool
    enable_waiter_screen: bool
    enable_kitchen_printing: bool
    enable_table_reservations: bool
    enable_reservation_preorder: bool
    enable_outside_orders: bool
    require_online_payment_for_reservations: bool
    receipt_header: str | None
    receipt_footer: str | None
    receipt_show_logo: bool
    qr_public_base_url: str | None
    qr_print_note: str | None
    qr_show_table_name: bool
    tables_count: int
    subscription_status: str
    created_at: datetime
    updated_at: datetime


class RestaurantTableCreate(BaseModel):
    number: int = Field(ge=1, le=500)
    name: str | None = None
    zone: str | None = None
    seats: int = Field(default=4, ge=1, le=50)
    is_active: bool = True
    is_reserved: bool = False


class RestaurantTableUpdate(BaseModel):
    number: int | None = Field(default=None, ge=1, le=500)
    name: str | None = None
    zone: str | None = None
    seats: int | None = Field(default=None, ge=1, le=50)
    is_active: bool | None = None
    is_reserved: bool | None = None


class RestaurantTableResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    restaurant_id: int
    number: int
    name: str | None
    zone: str | None
    seats: int
    qr_token: str
    is_active: bool
    is_reserved: bool
    opened_by_user_id: int | None = None
    opened_at: datetime | None = None
    bill_delivered_by_user_id: int | None = None
    bill_delivered_at: datetime | None = None
    closed_by_user_id: int | None = None
    closed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
