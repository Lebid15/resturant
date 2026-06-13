from datetime import datetime
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base
from app.models.mixins import TimestampMixin


class Restaurant(Base, TimestampMixin):
    __tablename__ = 'restaurants'

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    logo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    cover_image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(60), nullable=True)
    whatsapp: Mapped[str | None] = mapped_column(String(60), nullable=True)
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)
    city: Mapped[str | None] = mapped_column(String(120), nullable=True)
    country: Mapped[str | None] = mapped_column(String(120), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    primary_color: Mapped[str] = mapped_column(String(20), default='#d4a853')
    secondary_color: Mapped[str] = mapped_column(String(20), default='#111827')
    default_locale: Mapped[str] = mapped_column(String(5), default='ar')
    timezone: Mapped[str] = mapped_column(String(80), default='Asia/Damascus')
    theme_mode: Mapped[str] = mapped_column(String(20), default='system')
    currency: Mapped[str] = mapped_column(String(20), default='SYP')
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_open: Mapped[bool] = mapped_column(Boolean, default=True)
    allow_public_orders: Mapped[bool] = mapped_column(Boolean, default=True)
    public_order_mode: Mapped[str] = mapped_column(String(40), default='reception_approval')
    require_staff_acceptance: Mapped[bool] = mapped_column(Boolean, default=False)
    enable_kitchen_screen: Mapped[bool] = mapped_column(Boolean, default=True)
    enable_waiter_screen: Mapped[bool] = mapped_column(Boolean, default=True)
    enable_kitchen_printing: Mapped[bool] = mapped_column(Boolean, default=True)
    enable_table_reservations: Mapped[bool] = mapped_column(Boolean, default=False)
    enable_reservation_preorder: Mapped[bool] = mapped_column(Boolean, default=False)
    enable_outside_orders: Mapped[bool] = mapped_column(Boolean, default=False)
    require_online_payment_for_reservations: Mapped[bool] = mapped_column(Boolean, default=True)
    receipt_header: Mapped[str | None] = mapped_column(String(255), nullable=True)
    receipt_footer: Mapped[str | None] = mapped_column(Text, nullable=True)
    receipt_show_logo: Mapped[bool] = mapped_column(Boolean, default=True)
    qr_public_base_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    qr_print_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    qr_show_table_name: Mapped[bool] = mapped_column(Boolean, default=True)
    tables_count: Mapped[int] = mapped_column(Integer, default=1)
    subscription_status: Mapped[str] = mapped_column(String(30), default='trial')

    users = relationship('User', back_populates='restaurant', cascade='all, delete-orphan')
    tables = relationship('RestaurantTable', back_populates='restaurant', cascade='all, delete-orphan')
    categories = relationship('Category', back_populates='restaurant', cascade='all, delete-orphan')
    products = relationship('Product', back_populates='restaurant', cascade='all, delete-orphan')
    orders = relationship('Order', back_populates='restaurant', cascade='all, delete-orphan')
    feedback = relationship('Feedback', back_populates='restaurant', cascade='all, delete-orphan')
    offers = relationship('Offer', back_populates='restaurant', cascade='all, delete-orphan')


class RestaurantTable(Base, TimestampMixin):
    __tablename__ = 'restaurant_tables'
    __table_args__ = (UniqueConstraint('restaurant_id', 'number', name='uq_restaurant_table_number'),)

    id: Mapped[int] = mapped_column(primary_key=True)
    restaurant_id: Mapped[int] = mapped_column(ForeignKey('restaurants.id', ondelete='CASCADE'), index=True)
    number: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    zone: Mapped[str | None] = mapped_column(String(120), nullable=True)
    seats: Mapped[int] = mapped_column(Integer, default=4)
    qr_token: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_reserved: Mapped[bool] = mapped_column(Boolean, default=False)
    opened_by_user_id: Mapped[int | None] = mapped_column(ForeignKey('users.id', ondelete='SET NULL'), nullable=True, index=True)
    opened_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    bill_delivered_by_user_id: Mapped[int | None] = mapped_column(ForeignKey('users.id', ondelete='SET NULL'), nullable=True, index=True)
    bill_delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    closed_by_user_id: Mapped[int | None] = mapped_column(ForeignKey('users.id', ondelete='SET NULL'), nullable=True, index=True)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    restaurant = relationship('Restaurant', back_populates='tables')
