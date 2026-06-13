from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.api.deps import require_restaurant_manager, require_restaurant_user
from app.db.session import get_db
from app.models.restaurant import Restaurant
from app.models.user import User
from app.schemas.restaurant import RestaurantResponse, RestaurantUpdate
from app.schemas.subscription import RestaurantSubscriptionStatusResponse, SubscriptionRequestCreate
from app.services.audit import write_audit_log
from app.services.tables import ensure_restaurant_tables
from app.services.subscriptions import get_subscription_policy

router = APIRouter()


@router.get('/profile', response_model=RestaurantResponse)
def get_profile(db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_user)):
    restaurant = db.get(Restaurant, current_user.restaurant_id)
    if not restaurant:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    return restaurant


@router.put('/profile', response_model=RestaurantResponse)
def update_profile(payload: RestaurantUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    restaurant = db.get(Restaurant, current_user.restaurant_id)
    if not restaurant:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    allowed = {
        'name','logo_url','cover_image_url','phone','whatsapp','address','city','country','description',
        'primary_color','secondary_color','default_locale','timezone','theme_mode','currency','is_open',
        'allow_public_orders','public_order_mode','require_staff_acceptance','enable_kitchen_screen','enable_waiter_screen',
        'enable_kitchen_printing','enable_table_reservations','enable_reservation_preorder','enable_outside_orders',
        'require_online_payment_for_reservations','receipt_header','receipt_footer','receipt_show_logo',
        'qr_public_base_url','qr_print_note','qr_show_table_name','tables_count'
    }
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        if field in allowed:
            setattr(restaurant, field, value)
    if not restaurant.enable_table_reservations:
        restaurant.enable_reservation_preorder = False
    if restaurant.enable_reservation_preorder or restaurant.enable_outside_orders:
        restaurant.require_online_payment_for_reservations = True
    if 'tables_count' in data:
        ensure_restaurant_tables(db, restaurant.id, restaurant.tables_count)
    write_audit_log(db, action='restaurant.profile_updated', current_user=current_user, restaurant_id=restaurant.id, entity_type='restaurant', entity_id=restaurant.id, metadata=data)
    db.commit()
    db.refresh(restaurant)
    return restaurant


@router.get('/subscription', response_model=RestaurantSubscriptionStatusResponse)
def get_subscription_status(db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_user)):
    restaurant = db.get(Restaurant, current_user.restaurant_id)
    if not restaurant:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    policy = get_subscription_policy(db, restaurant)
    subscription = policy.subscription
    return {
        'subscription_id': subscription.id if subscription else None,
        'status': policy.status,
        'start_date': subscription.start_date if subscription else None,
        'end_date': subscription.end_date if subscription else None,
        'days_remaining': policy.days_remaining,
        'is_expired': policy.is_expired,
        'is_expiring_soon': (policy.days_remaining is not None and 0 <= policy.days_remaining <= 7),
        'plan': policy.plan,
    }


@router.post('/subscription/request')
def request_subscription_change(payload: SubscriptionRequestCreate, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    restaurant = db.get(Restaurant, current_user.restaurant_id)
    if not restaurant:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    write_audit_log(
        db,
        action=f'subscription.{payload.request_type}_requested',
        current_user=current_user,
        restaurant_id=restaurant.id,
        entity_type='subscription_request',
        entity_id=restaurant.id,
        metadata={'request_type': payload.request_type, 'note': payload.note},
    )
    db.commit()
    return {'message': 'Subscription request saved'}
