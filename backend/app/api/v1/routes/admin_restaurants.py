from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.permissions import UserRole
from app.core.security import get_password_hash
from app.db.session import get_db
from app.models.menu import Product
from app.models.order import Order
from app.models.platform import RestaurantPlatformNote
from app.models.restaurant import Restaurant, RestaurantTable
from app.models.subscription import Plan, Subscription
from app.models.user import User
from app.schemas.platform import (
    PlatformDashboardResponse,
    PlatformMetricResponse,
    PlatformRestaurantOverviewResponse,
    PlatformSubscriptionAlertResponse,
    RestaurantPlatformNoteCreate,
    RestaurantPlatformNoteResponse,
    RestaurantPlatformNoteUpdate,
)
from app.schemas.restaurant import RestaurantCreate, RestaurantResponse, RestaurantUpdate
from app.services.audit import write_audit_log
from app.services.tables import ensure_restaurant_tables

router = APIRouter()

ACTIVE_ORDER_STATUSES = {'new', 'preparing', 'ready'}
EXPIRING_DAYS = 7


def _utc_today_bounds() -> tuple[datetime, datetime]:
    today = datetime.now(timezone.utc).date()
    start = datetime.combine(today, time.min, tzinfo=timezone.utc)
    end = start + timedelta(days=1)
    return start, end


def _days_remaining(end_date: date | None) -> int | None:
    if not end_date:
        return None
    return (end_date - date.today()).days


def _latest_subscription(db: Session, restaurant_id: int) -> Subscription | None:
    return db.scalar(
        select(Subscription)
        .where(Subscription.restaurant_id == restaurant_id)
        .order_by(Subscription.end_date.desc(), Subscription.id.desc())
        .limit(1)
    )


def _subscription_alert(
    restaurant: Restaurant,
    subscription: Subscription,
    plan: Plan | None,
) -> PlatformSubscriptionAlertResponse | None:
    days = _days_remaining(subscription.end_date)
    if days is None:
        return None
    severity = None
    if subscription.status == 'suspended':
        severity = 'danger'
    elif subscription.status != 'active' or days < 0:
        severity = 'danger'
    elif days <= EXPIRING_DAYS:
        severity = 'warning'
    if severity is None:
        return None
    return PlatformSubscriptionAlertResponse(
        subscription_id=subscription.id,
        restaurant_id=restaurant.id,
        restaurant_name=restaurant.name,
        plan_name_ar=plan.name_ar if plan else None,
        plan_name_en=plan.name_en if plan else None,
        status=subscription.status,
        end_date=subscription.end_date,
        days_remaining=days,
        severity=severity,
    )


def _restaurant_overview(db: Session, restaurant: Restaurant, today_start: datetime, today_end: datetime) -> PlatformRestaurantOverviewResponse:
    latest_subscription = _latest_subscription(db, restaurant.id)
    plan = db.get(Plan, latest_subscription.plan_id) if latest_subscription else None
    total_orders = db.scalar(select(func.count(Order.id)).where(Order.restaurant_id == restaurant.id)) or 0
    orders_today = db.scalar(
        select(func.count(Order.id)).where(
            Order.restaurant_id == restaurant.id,
            Order.created_at >= today_start,
            Order.created_at < today_end,
        )
    ) or 0
    active_orders = db.scalar(
        select(func.count(Order.id)).where(
            Order.restaurant_id == restaurant.id,
            Order.status.in_(list(ACTIVE_ORDER_STATUSES)),
        )
    ) or 0
    products_count = db.scalar(select(func.count(Product.id)).where(Product.restaurant_id == restaurant.id, Product.is_active == True)) or 0  # noqa: E712
    staff_count = db.scalar(select(func.count(User.id)).where(User.restaurant_id == restaurant.id, User.is_active == True)) or 0  # noqa: E712
    tables_count = db.scalar(select(func.count(RestaurantTable.id)).where(RestaurantTable.restaurant_id == restaurant.id, RestaurantTable.is_active == True)) or 0  # noqa: E712
    last_order_at = db.scalar(select(func.max(Order.created_at)).where(Order.restaurant_id == restaurant.id))
    latest_note = db.scalar(
        select(RestaurantPlatformNote)
        .where(RestaurantPlatformNote.restaurant_id == restaurant.id)
        .order_by(RestaurantPlatformNote.created_at.desc(), RestaurantPlatformNote.id.desc())
        .limit(1)
    )
    days = _days_remaining(latest_subscription.end_date) if latest_subscription else None
    status = latest_subscription.status if latest_subscription else restaurant.subscription_status
    attention_reason = None
    if not restaurant.is_active:
        attention_reason = 'restaurant_inactive'
    elif status == 'suspended':
        attention_reason = 'subscription_suspended'
    elif status != 'active' and status != 'trial':
        attention_reason = 'subscription_not_active'
    elif days is not None and days < 0:
        attention_reason = 'subscription_expired'
    elif days is not None and days <= EXPIRING_DAYS:
        attention_reason = 'subscription_expiring_soon'
    elif latest_note and latest_note.status in {'open', 'in_progress'} and latest_note.priority in {'high', 'critical'}:
        attention_reason = 'open_platform_note'

    activity_candidates = [restaurant.updated_at, last_order_at, latest_note.updated_at if latest_note else None]
    activity_candidates = [value for value in activity_candidates if value]
    last_activity_at = max(activity_candidates) if activity_candidates else None

    return PlatformRestaurantOverviewResponse(
        restaurant_id=restaurant.id,
        name=restaurant.name,
        slug=restaurant.slug,
        is_active=restaurant.is_active,
        is_open=restaurant.is_open,
        subscription_status=status,
        plan_name_ar=plan.name_ar if plan else None,
        plan_name_en=plan.name_en if plan else None,
        subscription_end_date=latest_subscription.end_date if latest_subscription else None,
        subscription_days_remaining=days,
        orders_today=orders_today,
        total_orders=total_orders,
        active_orders=active_orders,
        products_count=products_count,
        staff_count=staff_count,
        tables_count=tables_count,
        last_order_at=last_order_at,
        last_activity_at=last_activity_at,
        last_note=latest_note.note[:180] if latest_note else None,
        needs_attention=attention_reason is not None,
        attention_reason=attention_reason,
    )


@router.get('', response_model=list[RestaurantResponse])
def list_restaurants(
    q: str | None = Query(default=None),
    is_active: bool | None = None,
    limit: int = Query(default=200, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN)),
):
    stmt = select(Restaurant).order_by(Restaurant.id.desc()).limit(limit)
    if q:
        like = f'%{q}%'
        stmt = stmt.where((Restaurant.name.ilike(like)) | (Restaurant.slug.ilike(like)) | (Restaurant.phone.ilike(like)))
    if is_active is not None:
        stmt = stmt.where(Restaurant.is_active == is_active)
    return list(db.scalars(stmt))


@router.post('', response_model=RestaurantResponse)
def create_restaurant(payload: RestaurantCreate, db: Session = Depends(get_db), current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN))):
    if db.scalar(select(Restaurant).where(Restaurant.slug == payload.slug)):
        raise HTTPException(status_code=400, detail='Restaurant slug already exists')
    restaurant = Restaurant(**payload.model_dump(exclude={'owner_name', 'owner_username', 'owner_password'}))
    db.add(restaurant)
    db.flush()
    ensure_restaurant_tables(db, restaurant.id, restaurant.tables_count)
    if payload.owner_username and payload.owner_password:
        if db.scalar(select(User).where(User.username == payload.owner_username)):
            raise HTTPException(status_code=400, detail='Owner username already exists')
        db.add(User(
            restaurant_id=restaurant.id,
            name=payload.owner_name or 'Restaurant Owner',
            username=payload.owner_username,
            password_hash=get_password_hash(payload.owner_password),
            role=UserRole.RESTAURANT_OWNER.value,
            is_active=True,
        ))
    write_audit_log(db, action='restaurant.created', current_user=current_user, restaurant_id=restaurant.id, entity_type='restaurant', entity_id=restaurant.id)
    db.commit()
    db.refresh(restaurant)
    return restaurant


@router.get('/dashboard', response_model=PlatformDashboardResponse)
def dashboard(db: Session = Depends(get_db), current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN))):
    today_start, today_end = _utc_today_bounds()
    restaurants = list(db.scalars(select(Restaurant).order_by(Restaurant.updated_at.desc(), Restaurant.id.desc()).limit(500)))
    overviews = [_restaurant_overview(db, restaurant, today_start, today_end) for restaurant in restaurants]
    subscriptions_by_status_rows = db.execute(select(Subscription.status, func.count(Subscription.id)).group_by(Subscription.status)).all()
    subscriptions_by_status = {status: count for status, count in subscriptions_by_status_rows}
    open_notes = db.scalar(select(func.count(RestaurantPlatformNote.id)).where(RestaurantPlatformNote.status.in_(['open', 'in_progress']))) or 0
    plans_count = db.scalar(select(func.count(Plan.id)).where(Plan.is_active == True)) or 0  # noqa: E712
    active_subscriptions = 0
    expiring_soon = 0
    expired = 0
    suspended = 0
    alerts: list[PlatformSubscriptionAlertResponse] = []
    for restaurant in restaurants:
        subscription = _latest_subscription(db, restaurant.id)
        if not subscription:
            continue
        plan = db.get(Plan, subscription.plan_id)
        days = _days_remaining(subscription.end_date)
        if subscription.status == 'suspended':
            suspended += 1
        elif subscription.status == 'active' and days is not None and days >= 0:
            active_subscriptions += 1
            if days <= EXPIRING_DAYS:
                expiring_soon += 1
        else:
            expired += 1
        alert = _subscription_alert(restaurant, subscription, plan)
        if alert:
            alerts.append(alert)
    alerts.sort(key=lambda item: (item.severity != 'danger', item.days_remaining, item.end_date))
    recent_notes = list(db.scalars(
        select(RestaurantPlatformNote)
        .order_by(RestaurantPlatformNote.created_at.desc(), RestaurantPlatformNote.id.desc())
        .limit(8)
    ))
    metrics = PlatformMetricResponse(
        restaurants_count=len(restaurants),
        active_restaurants=sum(1 for row in restaurants if row.is_active),
        inactive_restaurants=sum(1 for row in restaurants if not row.is_active),
        open_restaurants=sum(1 for row in restaurants if row.is_open),
        closed_restaurants=sum(1 for row in restaurants if not row.is_open),
        orders_count=db.scalar(select(func.count(Order.id))) or 0,
        orders_today=db.scalar(select(func.count(Order.id)).where(Order.created_at >= today_start, Order.created_at < today_end)) or 0,
        active_orders=db.scalar(select(func.count(Order.id)).where(Order.status.in_(list(ACTIVE_ORDER_STATUSES)))) or 0,
        active_subscriptions=active_subscriptions,
        expiring_soon_subscriptions=expiring_soon,
        expired_subscriptions=expired,
        suspended_subscriptions=suspended,
        trial_restaurants=sum(1 for row in restaurants if row.subscription_status == 'trial'),
        plans_count=plans_count,
        open_notes=open_notes,
    )
    return PlatformDashboardResponse(
        metrics=metrics,
        restaurants=sorted(overviews, key=lambda row: (not row.needs_attention, -(row.last_activity_at.timestamp() if row.last_activity_at else 0)))[:40],
        subscription_alerts=alerts[:30],
        recent_notes=recent_notes,
        subscriptions_by_status=subscriptions_by_status,
    )


@router.get('/{restaurant_id}', response_model=RestaurantResponse)
def get_restaurant(restaurant_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN))):
    restaurant = db.get(Restaurant, restaurant_id)
    if not restaurant:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    return restaurant


@router.put('/{restaurant_id}', response_model=RestaurantResponse)
def update_restaurant(restaurant_id: int, payload: RestaurantUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN))):
    restaurant = db.get(Restaurant, restaurant_id)
    if not restaurant:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    data = payload.model_dump(exclude_unset=True)
    if 'slug' in data and data['slug'] != restaurant.slug:
        if db.scalar(select(Restaurant).where(Restaurant.slug == data['slug'])):
            raise HTTPException(status_code=400, detail='Restaurant slug already exists')
    for field, value in data.items():
        setattr(restaurant, field, value)
    if 'tables_count' in data:
        ensure_restaurant_tables(db, restaurant.id, restaurant.tables_count)
    write_audit_log(db, action='restaurant.updated', current_user=current_user, restaurant_id=restaurant.id, entity_type='restaurant', entity_id=restaurant.id, metadata=data)
    db.commit()
    db.refresh(restaurant)
    return restaurant


@router.put('/{restaurant_id}/activate', response_model=RestaurantResponse)
def activate_restaurant(restaurant_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN))):
    restaurant = db.get(Restaurant, restaurant_id)
    if not restaurant:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    restaurant.is_active = True
    if restaurant.subscription_status == 'suspended':
        restaurant.subscription_status = 'active'
    write_audit_log(db, action='restaurant.activated', current_user=current_user, restaurant_id=restaurant.id, entity_type='restaurant', entity_id=restaurant.id)
    db.commit()
    db.refresh(restaurant)
    return restaurant


@router.put('/{restaurant_id}/suspend', response_model=RestaurantResponse)
def suspend_restaurant(restaurant_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN))):
    restaurant = db.get(Restaurant, restaurant_id)
    if not restaurant:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    restaurant.is_active = False
    restaurant.subscription_status = 'suspended'
    write_audit_log(db, action='restaurant.suspended', current_user=current_user, restaurant_id=restaurant.id, entity_type='restaurant', entity_id=restaurant.id)
    db.commit()
    db.refresh(restaurant)
    return restaurant


@router.get('/{restaurant_id}/notes', response_model=list[RestaurantPlatformNoteResponse])
def list_restaurant_notes(
    restaurant_id: int,
    status: str | None = Query(default='active'),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN)),
):
    if not db.get(Restaurant, restaurant_id):
        raise HTTPException(status_code=404, detail='Restaurant not found')
    stmt = select(RestaurantPlatformNote).where(RestaurantPlatformNote.restaurant_id == restaurant_id)
    if status and status != 'all':
        if status == 'active':
            stmt = stmt.where(RestaurantPlatformNote.status.in_(['open', 'in_progress']))
        else:
            stmt = stmt.where(RestaurantPlatformNote.status == status)
    stmt = stmt.order_by(RestaurantPlatformNote.status.asc(), RestaurantPlatformNote.created_at.desc(), RestaurantPlatformNote.id.desc()).limit(100)
    return list(db.scalars(stmt))


@router.post('/{restaurant_id}/notes', response_model=RestaurantPlatformNoteResponse)
def create_restaurant_note(
    restaurant_id: int,
    payload: RestaurantPlatformNoteCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN)),
):
    if not db.get(Restaurant, restaurant_id):
        raise HTTPException(status_code=404, detail='Restaurant not found')
    note = RestaurantPlatformNote(
        restaurant_id=restaurant_id,
        created_by_user_id=current_user.id,
        title=payload.title,
        note=payload.note.strip(),
        priority=payload.priority,
        status='open',
        follow_up_at=payload.follow_up_at,
    )
    db.add(note)
    db.flush()
    write_audit_log(db, action='platform_note.created', current_user=current_user, restaurant_id=restaurant_id, entity_type='restaurant_platform_note', entity_id=note.id)
    db.commit()
    db.refresh(note)
    return note


@router.put('/{restaurant_id}/notes/{note_id}', response_model=RestaurantPlatformNoteResponse)
def update_restaurant_note(
    restaurant_id: int,
    note_id: int,
    payload: RestaurantPlatformNoteUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN)),
):
    note = db.get(RestaurantPlatformNote, note_id)
    if not note or note.restaurant_id != restaurant_id:
        raise HTTPException(status_code=404, detail='Note not found')
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(note, field, value)
    if data.get('status') == 'resolved' and note.resolved_at is None:
        note.resolved_at = datetime.now(timezone.utc)
    if data.get('status') in {'open', 'in_progress'}:
        note.resolved_at = None
    write_audit_log(db, action='platform_note.updated', current_user=current_user, restaurant_id=restaurant_id, entity_type='restaurant_platform_note', entity_id=note.id, metadata=data)
    db.commit()
    db.refresh(note)
    return note
