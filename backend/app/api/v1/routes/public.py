from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload
from app.core.enums import FeedbackType, OrderSource, OrderStatus, PublicOrderMode, ServiceRequestCode
from app.db.session import get_db
from app.models.menu import Category, OptionGroup, Product
from app.models.offer import Offer
from app.models.order import Order, OrderItem, OrderStatusHistory
from app.models.restaurant import Restaurant, RestaurantTable
from app.realtime.manager import manager
from app.schemas.feedback import FeedbackCreate, FeedbackResponse, PublicServiceRequestCreate
from app.schemas.order import OrderResponse, PublicOrderCreate
from app.models.feedback import Feedback
from datetime import datetime, timezone
from app.services.orders import create_order
from app.services.subscriptions import ensure_subscription_active_for_orders

router = APIRouter()


SERVICE_REQUEST_MESSAGES = {
    ServiceRequestCode.WAITER.value: 'طلب نادل',
    ServiceRequestCode.WATER.value: 'طلب ماء',
    ServiceRequestCode.NAPKINS.value: 'طلب مناديل',
    ServiceRequestCode.CLEANING.value: 'طلب تنظيف الطاولة',
    ServiceRequestCode.BILL.value: 'طلب الفاتورة',
    ServiceRequestCode.OTHER.value: 'طلب خدمة',
}



def public_restaurant_payload(restaurant: Restaurant) -> dict:
    return {
        'id': restaurant.id,
        'name': restaurant.name,
        'slug': restaurant.slug,
        'logo_url': restaurant.logo_url,
        'cover_image_url': restaurant.cover_image_url,
        'phone': restaurant.phone,
        'whatsapp': restaurant.whatsapp,
        'address': restaurant.address,
        'city': restaurant.city,
        'country': restaurant.country,
        'description': restaurant.description,
        'primary_color': restaurant.primary_color,
        'secondary_color': restaurant.secondary_color,
        'default_locale': restaurant.default_locale,
        'theme_mode': restaurant.theme_mode,
        'currency': restaurant.currency,
        'is_open': restaurant.is_open,
        'allow_public_orders': restaurant.allow_public_orders,
        'public_order_mode': restaurant.public_order_mode,
        'enable_table_reservations': restaurant.enable_table_reservations,
        'enable_reservation_preorder': restaurant.enable_reservation_preorder,
        'enable_outside_orders': restaurant.enable_outside_orders,
        'require_online_payment_for_reservations': restaurant.require_online_payment_for_reservations,
        'tables_count': restaurant.tables_count,
    }


@router.get('/restaurants/{slug}/tables/resolve')
def resolve_public_table(slug: str, token: str, db: Session = Depends(get_db)):
    restaurant = db.scalar(select(Restaurant).where(Restaurant.slug == slug))
    if not restaurant or not restaurant.is_active:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    table = db.scalar(
        select(RestaurantTable).where(
            RestaurantTable.restaurant_id == restaurant.id,
            RestaurantTable.qr_token == token.strip(),
            RestaurantTable.is_active == True,  # noqa: E712
        )
    )
    if not table:
        raise HTTPException(status_code=404, detail='Table not found')
    return {
        'restaurant_slug': restaurant.slug,
        'table_number': table.number,
        'table_name': table.name,
        'zone': table.zone,
        'seats': table.seats,
    }


@router.get('/restaurants/{slug}/menu')
def get_public_menu(slug: str, db: Session = Depends(get_db)):
    restaurant = db.scalar(select(Restaurant).where(Restaurant.slug == slug))
    if not restaurant or not restaurant.is_active:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    categories = list(db.scalars(
        select(Category)
        .options(selectinload(Category.products).selectinload(Product.option_groups).selectinload(OptionGroup.items))
        .where(Category.restaurant_id == restaurant.id, Category.is_active == True)  # noqa: E712
        .order_by(Category.sort_order, Category.id)
    ))
    now = datetime.now(timezone.utc)
    offers = list(db.scalars(
        select(Offer)
        .where(Offer.restaurant_id == restaurant.id, Offer.is_active == True, Offer.show_banner == True)  # noqa: E712
        .where((Offer.starts_at == None) | (Offer.starts_at <= now))  # noqa: E711
        .where((Offer.ends_at == None) | (Offer.ends_at >= now))  # noqa: E711
        .order_by(Offer.sort_order, Offer.id.desc())
        .limit(20)
    ))
    return {
        'restaurant': public_restaurant_payload(restaurant),
        'offers': [
            {
                'id': o.id,
                'title_ar': o.title_ar,
                'title_en': o.title_en,
                'description_ar': o.description_ar,
                'description_en': o.description_en,
                'image_url': o.image_url,
                'type': o.type,
                'discount_type': o.discount_type,
                'discount_value': str(o.discount_value),
                'target_product_id': o.target_product_id,
                'target_category_id': o.target_category_id,
                'starts_at': o.starts_at,
                'ends_at': o.ends_at,
                'show_banner': o.show_banner,
                'sort_order': o.sort_order,
            }
            for o in offers
        ],
        'categories': [
            {
                'id': c.id,
                'name_ar': c.name_ar,
                'name_en': c.name_en,
                'image_url': c.image_url,
                'icon': c.icon,
                'sort_order': c.sort_order,
                'products': [
                    {
                        'id': p.id,
                        'name_ar': p.name_ar,
                        'name_en': p.name_en,
                        'description_ar': p.description_ar,
                        'description_en': p.description_en,
                        'image_url': p.image_url,
                        'price': str(p.price),
                        'discount_price': str(p.discount_price) if p.discount_price is not None else None,
                        'calories': p.calories,
                        'preparation_minutes': p.preparation_minutes,
                        'tags': p.tags,
                        'allergens': p.allergens,
                        'is_available': p.is_available,
                        'is_featured': p.is_featured,
                        'sort_order': p.sort_order,
                        'option_groups': [
                            {
                                'id': g.id,
                                'name_ar': g.name_ar,
                                'name_en': g.name_en,
                                'selection_type': g.selection_type,
                                'is_required': g.is_required,
                                'min_select': g.min_select,
                                'max_select': g.max_select,
                                'sort_order': g.sort_order,
                                'items': [
                                    {
                                        'id': i.id,
                                        'name_ar': i.name_ar,
                                        'name_en': i.name_en,
                                        'price_delta': str(i.price_delta),
                                        'sort_order': i.sort_order,
                                        'is_active': i.is_active,
                                    }
                                    for i in sorted(g.items, key=lambda item: (item.sort_order, item.id)) if i.is_active
                                ],
                            }
                            for g in sorted(p.option_groups, key=lambda group: (group.sort_order, group.id)) if g.is_active
                        ],
                    }
                    for p in sorted(c.products, key=lambda product: (product.sort_order, product.id))
                    if p.is_available and p.is_active
                ],
            }
            for c in categories
        ],
    }


@router.post('/orders', response_model=OrderResponse)
async def create_public_order(payload: PublicOrderCreate, db: Session = Depends(get_db)):
    restaurant = db.scalar(select(Restaurant).where(Restaurant.slug == payload.restaurant_slug))
    if not restaurant or not restaurant.is_active:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    if not restaurant.is_open:
        raise HTTPException(status_code=400, detail='Restaurant is closed')
    order_mode = restaurant.public_order_mode or (PublicOrderMode.RECEPTION_APPROVAL.value if restaurant.require_staff_acceptance else PublicOrderMode.DIRECT_TO_KITCHEN.value)
    if not restaurant.allow_public_orders or order_mode == PublicOrderMode.MENU_ONLY.value:
        raise HTTPException(status_code=400, detail='Public ordering is disabled')
    if payload.table_token:
        table = db.scalar(
            select(RestaurantTable).where(
                RestaurantTable.restaurant_id == restaurant.id,
                RestaurantTable.qr_token == payload.table_token.strip(),
                RestaurantTable.is_active == True,  # noqa: E712
            )
        )
        if not table:
            raise HTTPException(status_code=400, detail='Invalid table QR token')
        payload.table_number = table.number
    ensure_subscription_active_for_orders(db, restaurant)

    order = create_order(db, restaurant=restaurant, payload=payload, source=OrderSource.QR_MENU, current_user=None)
    if order_mode == PublicOrderMode.DIRECT_TO_KITCHEN.value:
        order.sent_to_kitchen_at = datetime.now(timezone.utc)
        db.add(OrderStatusHistory(
            order_id=order.id,
            user_id=None,
            from_status=order.status,
            to_status=order.status,
            note='auto_sent_to_kitchen_from_public_menu',
        ))
    db.commit()
    order = db.scalar(select(Order).options(selectinload(Order.items).selectinload(OrderItem.options)).where(Order.id == order.id))
    await manager.broadcast_to_restaurant(restaurant.id, {
        'type': 'order_created',
        'order_id': order.id,
        'order_number': order.order_number,
        'table_number': order.table_number,
        'total': str(order.total),
        'source': order.source,
    })
    return order


@router.get('/restaurants/{slug}/orders/status', response_model=OrderResponse)
def get_public_order_status(slug: str, order_number: str, db: Session = Depends(get_db)):
    restaurant = db.scalar(select(Restaurant).where(Restaurant.slug == slug))
    if not restaurant or not restaurant.is_active:
        raise HTTPException(status_code=404, detail='Restaurant not found')

    normalized_order_number = order_number.strip().upper().lstrip('#')
    if not normalized_order_number:
        raise HTTPException(status_code=400, detail='Order number is required')

    order = db.scalar(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.options))
        .where(Order.restaurant_id == restaurant.id, Order.order_number == normalized_order_number)
    )
    if not order:
        raise HTTPException(status_code=404, detail='Order not found')
    return order



@router.post('/service-requests', response_model=FeedbackResponse)
async def create_public_service_request(payload: PublicServiceRequestCreate, db: Session = Depends(get_db)):
    restaurant = db.scalar(select(Restaurant).where(Restaurant.slug == payload.restaurant_slug))
    if not restaurant or not restaurant.is_active:
        raise HTTPException(status_code=404, detail='Restaurant not found')

    table_number = payload.table_number
    if payload.table_token:
        table = db.scalar(
            select(RestaurantTable).where(
                RestaurantTable.restaurant_id == restaurant.id,
                RestaurantTable.qr_token == payload.table_token.strip(),
                RestaurantTable.is_active == True,  # noqa: E712
            )
        )
        if not table:
            raise HTTPException(status_code=400, detail='Invalid table QR token')
        table_number = table.number

    if table_number is not None:
        table = db.scalar(
            select(RestaurantTable).where(
                RestaurantTable.restaurant_id == restaurant.id,
                RestaurantTable.number == table_number,
                RestaurantTable.is_active == True,  # noqa: E712
            )
        )
        if table:
            now = datetime.now(timezone.utc)
            if not table.is_reserved:
                table.opened_at = now
                table.opened_by_user_id = None
            table.is_reserved = True
            table.closed_at = None
            table.closed_by_user_id = None

    service_code = payload.service_code if payload.service_code in {code.value for code in ServiceRequestCode} else ServiceRequestCode.OTHER.value
    normalized_order_number = payload.order_number.strip().upper().lstrip('#') if payload.order_number else None
    order_id = None
    if normalized_order_number:
        order = db.scalar(select(Order).where(Order.restaurant_id == restaurant.id, Order.order_number == normalized_order_number))
        if not order:
            raise HTTPException(status_code=404, detail='Order not found')
        order_id = order.id
        if table_number is None:
            table_number = order.table_number

    base_message = SERVICE_REQUEST_MESSAGES.get(service_code, SERVICE_REQUEST_MESSAGES[ServiceRequestCode.OTHER.value])
    final_message = payload.message.strip() if payload.message else base_message
    feedback = Feedback(
        restaurant_id=restaurant.id,
        order_id=order_id,
        table_number=table_number,
        type=FeedbackType.SERVICE_REQUEST.value,
        service_code=service_code,
        priority=payload.priority if payload.priority in {'low', 'normal', 'high', 'urgent'} else 'normal',
        message=final_message,
    )
    db.add(feedback)
    db.commit()
    db.refresh(feedback)
    await manager.broadcast_to_restaurant(restaurant.id, {
        'type': 'service_request_created',
        'request_id': feedback.id,
        'service_code': feedback.service_code,
        'table_number': feedback.table_number,
        'message': feedback.message,
    })
    return feedback


@router.post('/feedback', response_model=FeedbackResponse)
def create_feedback(payload: FeedbackCreate, db: Session = Depends(get_db)):
    restaurant = db.scalar(select(Restaurant).where(Restaurant.slug == payload.restaurant_slug))
    if not restaurant or not restaurant.is_active:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    order_id = None
    if payload.order_number:
        normalized_order_number = payload.order_number.strip().upper().lstrip('#')
        order = db.scalar(select(Order).where(Order.restaurant_id == restaurant.id, Order.order_number == normalized_order_number))
        if not order:
            raise HTTPException(status_code=404, detail='Order not found')
        order_id = order.id
    feedback = Feedback(
        restaurant_id=restaurant.id,
        order_id=order_id,
        table_number=payload.table_number,
        customer_name=payload.customer_name,
        customer_phone=payload.customer_phone,
        rating=payload.rating,
        type=FeedbackType.COMPLAINT.value,
        service_code=None,
        priority='normal',
        message=payload.message,
    )
    db.add(feedback)
    db.commit()
    db.refresh(feedback)
    return feedback
