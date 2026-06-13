from decimal import Decimal
from sqlalchemy import Boolean, ForeignKey, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base
from app.models.mixins import TimestampMixin


class Category(Base, TimestampMixin):
    __tablename__ = 'categories'
    __table_args__ = (UniqueConstraint('restaurant_id', 'name_ar', name='uq_category_restaurant_name_ar'),)

    id: Mapped[int] = mapped_column(primary_key=True)
    restaurant_id: Mapped[int] = mapped_column(ForeignKey('restaurants.id', ondelete='CASCADE'), index=True)
    name_ar: Mapped[str] = mapped_column(String(180), nullable=False)
    name_en: Mapped[str | None] = mapped_column(String(180), nullable=True)
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    icon: Mapped[str | None] = mapped_column(String(120), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    restaurant = relationship('Restaurant', back_populates='categories')
    products = relationship('Product', back_populates='category', cascade='all, delete-orphan')


class Product(Base, TimestampMixin):
    __tablename__ = 'products'
    __table_args__ = (UniqueConstraint('restaurant_id', 'category_id', 'name_ar', name='uq_product_category_name_ar'),)

    id: Mapped[int] = mapped_column(primary_key=True)
    restaurant_id: Mapped[int] = mapped_column(ForeignKey('restaurants.id', ondelete='CASCADE'), index=True)
    category_id: Mapped[int] = mapped_column(ForeignKey('categories.id', ondelete='CASCADE'), index=True)
    sku: Mapped[str | None] = mapped_column(String(80), nullable=True)
    name_ar: Mapped[str] = mapped_column(String(180), nullable=False)
    name_en: Mapped[str | None] = mapped_column(String(180), nullable=True)
    description_ar: Mapped[str | None] = mapped_column(Text, nullable=True)
    description_en: Mapped[str | None] = mapped_column(Text, nullable=True)
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=0)
    discount_price: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    calories: Mapped[int | None] = mapped_column(Integer, nullable=True)
    preparation_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    kitchen_station: Mapped[str] = mapped_column(String(80), default='main', index=True)
    tags: Mapped[str | None] = mapped_column(Text, nullable=True)
    allergens: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    restaurant = relationship('Restaurant', back_populates='products')
    category = relationship('Category', back_populates='products')
    option_groups = relationship('OptionGroup', back_populates='product', cascade='all, delete-orphan')


class OptionGroup(Base, TimestampMixin):
    __tablename__ = 'option_groups'

    id: Mapped[int] = mapped_column(primary_key=True)
    restaurant_id: Mapped[int] = mapped_column(ForeignKey('restaurants.id', ondelete='CASCADE'), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey('products.id', ondelete='CASCADE'), index=True)
    name_ar: Mapped[str] = mapped_column(String(180), nullable=False)
    name_en: Mapped[str | None] = mapped_column(String(180), nullable=True)
    selection_type: Mapped[str] = mapped_column(String(20), default='single')  # single | multiple
    is_required: Mapped[bool] = mapped_column(Boolean, default=False)
    min_select: Mapped[int] = mapped_column(Integer, default=0)
    max_select: Mapped[int] = mapped_column(Integer, default=1)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    product = relationship('Product', back_populates='option_groups')
    items = relationship('OptionItem', back_populates='group', cascade='all, delete-orphan')


class OptionItem(Base, TimestampMixin):
    __tablename__ = 'option_items'

    id: Mapped[int] = mapped_column(primary_key=True)
    option_group_id: Mapped[int] = mapped_column(ForeignKey('option_groups.id', ondelete='CASCADE'), index=True)
    name_ar: Mapped[str] = mapped_column(String(180), nullable=False)
    name_en: Mapped[str | None] = mapped_column(String(180), nullable=True)
    price_delta: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=0)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    group = relationship('OptionGroup', back_populates='items')
