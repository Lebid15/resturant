from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.api.deps import require_roles
from app.core.permissions import UserRole
from app.db.session import get_db
from app.models.restaurant import Restaurant
from app.models.subscription import Plan, Subscription
from app.models.user import User
from app.schemas.subscription import PlanCreate, PlanResponse, PlanUpdate, SubscriptionCreate, SubscriptionResponse, SubscriptionUpdate
from app.schemas.platform import SubscriptionExtendRequest
from app.services.audit import write_audit_log

router = APIRouter()


@router.get('/plans', response_model=list[PlanResponse])
def list_plans(db: Session = Depends(get_db), current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN))):
    return list(db.scalars(select(Plan).order_by(Plan.id.desc())))


@router.post('/plans', response_model=PlanResponse)
def create_plan(payload: PlanCreate, db: Session = Depends(get_db), current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN))):
    plan = Plan(**payload.model_dump())
    db.add(plan)
    db.flush()
    write_audit_log(db, action='plan.created', current_user=current_user, entity_type='plan', entity_id=plan.id)
    db.commit()
    db.refresh(plan)
    return plan


@router.put('/plans/{plan_id}', response_model=PlanResponse)
def update_plan(plan_id: int, payload: PlanUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN))):
    plan = db.get(Plan, plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail='Plan not found')
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(plan, field, value)
    write_audit_log(db, action='plan.updated', current_user=current_user, entity_type='plan', entity_id=plan.id, metadata=data)
    db.commit()
    db.refresh(plan)
    return plan


@router.delete('/plans/{plan_id}')
def delete_plan(plan_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN))):
    plan = db.get(Plan, plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail='Plan not found')
    plan.is_active = False
    write_audit_log(db, action='plan.disabled', current_user=current_user, entity_type='plan', entity_id=plan.id)
    db.commit()
    return {'message': 'Plan disabled'}


@router.get('/subscriptions', response_model=list[SubscriptionResponse])
def list_subscriptions(db: Session = Depends(get_db), current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN))):
    return list(db.scalars(select(Subscription).order_by(Subscription.id.desc())))


@router.post('/subscriptions', response_model=SubscriptionResponse)
def create_subscription(payload: SubscriptionCreate, db: Session = Depends(get_db), current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN))):
    restaurant = db.get(Restaurant, payload.restaurant_id)
    if not restaurant:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    plan = db.get(Plan, payload.plan_id)
    if not plan or not plan.is_active:
        raise HTTPException(status_code=404, detail='Active plan not found')
    if payload.end_date < payload.start_date:
        raise HTTPException(status_code=400, detail='Subscription end date must be after start date')
    subscription = Subscription(**payload.model_dump())
    restaurant.subscription_status = payload.status
    db.add(subscription)
    db.flush()
    write_audit_log(db, action='subscription.created', current_user=current_user, restaurant_id=restaurant.id, entity_type='subscription', entity_id=subscription.id)
    db.commit()
    db.refresh(subscription)
    return subscription


@router.put('/subscriptions/{subscription_id}', response_model=SubscriptionResponse)
def update_subscription(subscription_id: int, payload: SubscriptionUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN))):
    subscription = db.get(Subscription, subscription_id)
    if not subscription:
        raise HTTPException(status_code=404, detail='Subscription not found')
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(subscription, field, value)
    if subscription.end_date < subscription.start_date:
        raise HTTPException(status_code=400, detail='Subscription end date must be after start date')
    restaurant = db.get(Restaurant, subscription.restaurant_id)
    if restaurant and subscription.status:
        restaurant.subscription_status = subscription.status
    write_audit_log(db, action='subscription.updated', current_user=current_user, restaurant_id=subscription.restaurant_id, entity_type='subscription', entity_id=subscription.id, metadata=data)
    db.commit()
    db.refresh(subscription)
    return subscription


@router.post('/subscriptions/{subscription_id}/extend', response_model=SubscriptionResponse)
def extend_subscription(
    subscription_id: int,
    payload: SubscriptionExtendRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.PLATFORM_ADMIN)),
):
    subscription = db.get(Subscription, subscription_id)
    if not subscription:
        raise HTTPException(status_code=404, detail='Subscription not found')
    base_date = subscription.end_date if subscription.end_date >= date.today() else date.today()
    subscription.end_date = base_date + timedelta(days=payload.days)
    subscription.status = payload.status
    restaurant = db.get(Restaurant, subscription.restaurant_id)
    if restaurant:
        restaurant.subscription_status = payload.status
    write_audit_log(
        db,
        action='subscription.extended',
        current_user=current_user,
        restaurant_id=subscription.restaurant_id,
        entity_type='subscription',
        entity_id=subscription.id,
        metadata={'days': payload.days, 'status': payload.status},
    )
    db.commit()
    db.refresh(subscription)
    return subscription
