from dataclasses import dataclass
from datetime import date

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.permissions import STAFF_ROLES
from app.models.menu import Product
from app.models.restaurant import Restaurant
from app.models.subscription import Plan, Subscription
from app.models.user import User

ACTIVE_SUBSCRIPTION_STATUSES = {'active', 'trial'}
BLOCKING_SUBSCRIPTION_STATUSES = {'expired', 'suspended', 'cancelled', 'inactive'}


@dataclass(frozen=True)
class SubscriptionPolicy:
    subscription: Subscription | None
    plan: Plan | None
    is_active: bool
    is_expired: bool
    status: str
    days_remaining: int | None


def get_latest_subscription(db: Session, restaurant_id: int) -> Subscription | None:
    return db.scalar(
        select(Subscription)
        .options(selectinload(Subscription.plan))
        .where(Subscription.restaurant_id == restaurant_id)
        .order_by(Subscription.end_date.desc(), Subscription.id.desc())
    )


def get_subscription_policy(db: Session, restaurant: Restaurant) -> SubscriptionPolicy:
    subscription = get_latest_subscription(db, restaurant.id)
    today = date.today()

    if not subscription:
        status_value = restaurant.subscription_status or 'trial'
        is_expired = status_value in BLOCKING_SUBSCRIPTION_STATUSES
        return SubscriptionPolicy(
            subscription=None,
            plan=None,
            is_active=not is_expired,
            is_expired=is_expired,
            status=status_value,
            days_remaining=None,
        )

    days_remaining = (subscription.end_date - today).days
    status_value = subscription.status or restaurant.subscription_status or 'trial'
    is_expired = days_remaining < 0 or status_value in BLOCKING_SUBSCRIPTION_STATUSES

    if is_expired and restaurant.subscription_status != 'expired':
        restaurant.subscription_status = 'expired'
    elif not is_expired and restaurant.subscription_status != status_value:
        restaurant.subscription_status = status_value

    return SubscriptionPolicy(
        subscription=subscription,
        plan=subscription.plan,
        is_active=not is_expired,
        is_expired=is_expired,
        status='expired' if is_expired else status_value,
        days_remaining=days_remaining,
    )


def ensure_subscription_active_for_orders(db: Session, restaurant: Restaurant) -> None:
    policy = get_subscription_policy(db, restaurant)
    if not policy.is_active:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail='Restaurant subscription is not active. Public ordering is disabled until renewal.',
        )


def ensure_product_limit_available(db: Session, restaurant: Restaurant) -> None:
    policy = get_subscription_policy(db, restaurant)
    if not policy.is_active:
        raise HTTPException(status_code=status.HTTP_402_PAYMENT_REQUIRED, detail='Restaurant subscription is not active')
    if not policy.plan:
        return
    products_count = db.scalar(
        select(func.count(Product.id)).where(
            Product.restaurant_id == restaurant.id,
            Product.is_active == True,  # noqa: E712
        )
    ) or 0
    if products_count >= policy.plan.max_products:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f'Plan product limit reached: {policy.plan.max_products}',
        )


def ensure_staff_limit_available(db: Session, restaurant: Restaurant) -> None:
    policy = get_subscription_policy(db, restaurant)
    if not policy.is_active:
        raise HTTPException(status_code=status.HTTP_402_PAYMENT_REQUIRED, detail='Restaurant subscription is not active')
    if not policy.plan:
        return
    staff_count = db.scalar(
        select(func.count(User.id)).where(
            User.restaurant_id == restaurant.id,
            User.role.in_({role.value for role in STAFF_ROLES}),
        )
    ) or 0
    if staff_count >= policy.plan.max_staff:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f'Plan staff limit reached: {policy.plan.max_staff}',
        )
