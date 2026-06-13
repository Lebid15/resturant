from datetime import date
from decimal import Decimal
from sqlalchemy import Boolean, Date, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base
from app.models.mixins import TimestampMixin


class Plan(Base, TimestampMixin):
    __tablename__ = 'plans'

    id: Mapped[int] = mapped_column(primary_key=True)
    name_ar: Mapped[str] = mapped_column(String(160), nullable=False)
    name_en: Mapped[str | None] = mapped_column(String(160), nullable=True)
    price: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=0)
    duration_days: Mapped[int] = mapped_column(Integer, default=30)
    features: Mapped[str | None] = mapped_column(Text, nullable=True)
    max_products: Mapped[int] = mapped_column(Integer, default=500)
    max_staff: Mapped[int] = mapped_column(Integer, default=10)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    subscriptions = relationship('Subscription', back_populates='plan')


class Subscription(Base, TimestampMixin):
    __tablename__ = 'subscriptions'

    id: Mapped[int] = mapped_column(primary_key=True)
    restaurant_id: Mapped[int] = mapped_column(ForeignKey('restaurants.id', ondelete='CASCADE'), index=True)
    plan_id: Mapped[int] = mapped_column(ForeignKey('plans.id', ondelete='RESTRICT'), index=True)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default='active')

    plan = relationship('Plan', back_populates='subscriptions')
