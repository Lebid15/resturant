from __future__ import annotations

from datetime import datetime, time, timezone
from decimal import Decimal
from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import desc, distinct, func, select
from sqlalchemy.orm import Session

from app.api.deps import require_reports_access
from app.db.session import get_db
from app.models.feedback import Feedback
from app.models.kitchen import KitchenShortage
from app.models.menu import Category, Product
from app.models.order import Order, OrderItem
from app.models.restaurant import RestaurantTable
from app.models.user import User
from app.services.subscriptions import get_subscription_policy

router = APIRouter()

ACTIVE_ORDER_STATUSES = {'new', 'preparing', 'ready'}
INVALID_REVENUE_STATUSES = {'cancelled'}
OPEN_FEEDBACK_STATUSES = {'new', 'in_review'}
OPEN_SHORTAGE_STATUSES = {'open', 'in_progress'}
DEFAULT_PREPARATION_MINUTES = 20


def money(value: object) -> str:
    if value is None:
        return '0.00'
    return str(Decimal(value).quantize(Decimal('0.01')))


def percent(value: int | float, total: int | float) -> int:
    if not total:
        return 0
    return max(0, min(100, round((float(value) / float(total)) * 100)))


def active_today_bounds() -> tuple[datetime, datetime]:
    today = datetime.now(timezone.utc).date()
    return datetime.combine(today, time.min, tzinfo=timezone.utc), datetime.combine(today, time.max, tzinfo=timezone.utc)


def order_age_minutes(order: Order) -> int:
    base = order.sent_to_kitchen_at or order.accepted_at or order.created_at
    if not base:
        return 0
    now = datetime.now(timezone.utc)
    if base.tzinfo is None:
        base = base.replace(tzinfo=timezone.utc)
    return max(0, int((now - base).total_seconds() // 60))


def expected_minutes(order: Order) -> int:
    return int(order.estimated_preparation_minutes or DEFAULT_PREPARATION_MINUTES)


def build_recommendations(*, menu_score: int, overdue_count: int, critical_shortages: int, open_complaints: int, missing_images: int, missing_preparation: int, subscription_expired: bool) -> list[dict[str, Any]]:
    recommendations: list[dict[str, Any]] = []
    if subscription_expired:
        recommendations.append({
            'code': 'subscription_expired',
            'severity': 'critical',
            'title_ar': 'الاشتراك يحتاج تجديد',
            'title_en': 'Subscription needs renewal',
            'description_ar': 'الاشتراك غير فعال وقد يؤثر على استقبال الطلبات العامة وإدارة الموارد.',
            'description_en': 'The subscription is not active and may affect public ordering and resource management.',
            'action_url': '/restaurant/settings',
        })
    if overdue_count:
        recommendations.append({
            'code': 'overdue_orders',
            'severity': 'high',
            'title_ar': 'يوجد طلبات متأخرة',
            'title_en': 'There are overdue orders',
            'description_ar': 'راجع شاشة الطلبات والمطبخ لمعرفة الطلبات التي تجاوزت وقت التحضير المتوقع.',
            'description_en': 'Check orders and kitchen screens for orders that exceeded the expected preparation time.',
            'action_url': '/restaurant/orders',
        })
    if critical_shortages:
        recommendations.append({
            'code': 'critical_shortages',
            'severity': 'critical',
            'title_ar': 'نواقص حرجة في المطبخ',
            'title_en': 'Critical kitchen shortages',
            'description_ar': 'يوجد مواد مصنفة كحرجة. عالجها أو عطّل الأصناف المتأثرة مؤقتاً.',
            'description_en': 'Some materials are marked as critical. Resolve them or temporarily disable affected items.',
            'action_url': '/restaurant/inventory',
        })
    if open_complaints:
        recommendations.append({
            'code': 'open_complaints',
            'severity': 'high',
            'title_ar': 'شكاوى تحتاج متابعة',
            'title_en': 'Complaints need follow-up',
            'description_ar': 'إغلاق الشكاوى بسرعة يحافظ على جودة تجربة المطعم الفاخر.',
            'description_en': 'Resolving complaints quickly protects the premium dining experience.',
            'action_url': '/restaurant/complaints',
        })
    if missing_images:
        recommendations.append({
            'code': 'missing_images',
            'severity': 'normal',
            'title_ar': 'أصناف بدون صور',
            'title_en': 'Menu items missing images',
            'description_ar': 'الصور الواضحة ترفع جودة المنيو وتساعد الزبون على الاختيار.',
            'description_en': 'Clear images improve menu quality and help guests decide faster.',
            'action_url': '/restaurant/products',
        })
    if missing_preparation:
        recommendations.append({
            'code': 'missing_preparation_time',
            'severity': 'normal',
            'title_ar': 'أوقات التحضير غير مكتملة',
            'title_en': 'Preparation times are incomplete',
            'description_ar': 'إضافة وقت تحضير لكل صنف يجعل مؤشرات المطبخ والتأخير أدق.',
            'description_en': 'Adding prep time to each item makes kitchen and delay metrics more accurate.',
            'action_url': '/restaurant/products',
        })
    if menu_score < 75:
        recommendations.append({
            'code': 'menu_quality',
            'severity': 'normal',
            'title_ar': 'جاهزية المنيو تحتاج تحسين',
            'title_en': 'Menu readiness needs improvement',
            'description_ar': 'راجع الصور، الوصف، الترجمة، التوفر، ومحطات التحضير قبل الاعتماد النهائي.',
            'description_en': 'Review images, descriptions, translations, availability, and kitchen stations before final launch.',
            'action_url': '/restaurant/products',
        })
    return recommendations[:8]


@router.get('/owner-dashboard')
def owner_dashboard(db: Session = Depends(get_db), current_user: User = Depends(require_reports_access)):
    restaurant_id = current_user.restaurant_id
    start, end = active_today_bounds()

    orders_today = db.scalar(select(func.count(Order.id)).where(Order.restaurant_id == restaurant_id, Order.created_at >= start, Order.created_at <= end)) or 0
    revenue_today = db.scalar(select(func.coalesce(func.sum(Order.total), 0)).where(Order.restaurant_id == restaurant_id, Order.created_at >= start, Order.created_at <= end, ~Order.status.in_(INVALID_REVENUE_STATUSES))) or 0
    cancelled_today = db.scalar(select(func.count(Order.id)).where(Order.restaurant_id == restaurant_id, Order.created_at >= start, Order.created_at <= end, Order.status == 'cancelled')) or 0
    delivered_today = db.scalar(select(func.count(Order.id)).where(Order.restaurant_id == restaurant_id, Order.created_at >= start, Order.created_at <= end, Order.status == 'delivered')) or 0

    active_orders = db.scalars(select(Order).where(Order.restaurant_id == restaurant_id, Order.status.in_(ACTIVE_ORDER_STATUSES)).order_by(Order.created_at.asc()).limit(80)).all()
    overdue_orders = [order for order in active_orders if order_age_minutes(order) > expected_minutes(order)]
    average_order = Decimal(revenue_today) / Decimal(max(1, (orders_today - cancelled_today))) if orders_today else Decimal('0')

    categories_total = db.scalar(select(func.count(Category.id)).where(Category.restaurant_id == restaurant_id)) or 0
    categories_active = db.scalar(select(func.count(Category.id)).where(Category.restaurant_id == restaurant_id, Category.is_active == True)) or 0  # noqa: E712
    categories_without_image = db.scalar(select(func.count(Category.id)).where(Category.restaurant_id == restaurant_id, Category.is_active == True, (Category.image_url == None) | (Category.image_url == ''))) or 0  # noqa: E711,E712
    empty_categories = db.execute(
        select(Category.id)
        .outerjoin(Product, (Product.category_id == Category.id) & (Product.is_active == True))  # noqa: E712
        .where(Category.restaurant_id == restaurant_id, Category.is_active == True)  # noqa: E712
        .group_by(Category.id)
        .having(func.count(Product.id) == 0)
    ).all()

    products_total = db.scalar(select(func.count(Product.id)).where(Product.restaurant_id == restaurant_id, Product.is_active == True)) or 0  # noqa: E712
    products_available = db.scalar(select(func.count(Product.id)).where(Product.restaurant_id == restaurant_id, Product.is_active == True, Product.is_available == True)) or 0  # noqa: E712
    products_unavailable = db.scalar(select(func.count(Product.id)).where(Product.restaurant_id == restaurant_id, Product.is_active == True, Product.is_available == False)) or 0  # noqa: E712
    products_without_image = db.scalar(select(func.count(Product.id)).where(Product.restaurant_id == restaurant_id, Product.is_active == True, (Product.image_url == None) | (Product.image_url == ''))) or 0  # noqa: E711,E712
    products_without_description = db.scalar(select(func.count(Product.id)).where(Product.restaurant_id == restaurant_id, Product.is_active == True, (Product.description_ar == None) | (Product.description_ar == ''))) or 0  # noqa: E711,E712
    products_without_english = db.scalar(select(func.count(Product.id)).where(Product.restaurant_id == restaurant_id, Product.is_active == True, (Product.name_en == None) | (Product.name_en == ''))) or 0  # noqa: E711,E712
    products_without_preparation = db.scalar(select(func.count(Product.id)).where(Product.restaurant_id == restaurant_id, Product.is_active == True, Product.preparation_minutes == None)) or 0  # noqa: E711,E712
    products_without_station = db.scalar(select(func.count(Product.id)).where(Product.restaurant_id == restaurant_id, Product.is_active == True, (Product.kitchen_station == None) | (Product.kitchen_station == '') | (Product.kitchen_station == 'main'))) or 0  # noqa: E711,E712
    featured_products = db.scalar(select(func.count(Product.id)).where(Product.restaurant_id == restaurant_id, Product.is_active == True, Product.is_featured == True)) or 0  # noqa: E712

    readiness_checks = [
        ('categories_images', categories_active - categories_without_image, categories_active, 15),
        ('products_images', products_total - products_without_image, products_total, 25),
        ('descriptions', products_total - products_without_description, products_total, 15),
        ('english_names', products_total - products_without_english, products_total, 10),
        ('preparation_times', products_total - products_without_preparation, products_total, 15),
        ('availability', products_available, products_total, 10),
        ('non_empty_categories', categories_active - len(empty_categories), categories_active, 10),
    ]
    menu_score = 0
    for _, current, total, weight in readiness_checks:
        menu_score += weight if not total else round(weight * max(0, current) / total)
    menu_score = max(0, min(100, menu_score))

    service_requests_open = db.scalar(select(func.count(Feedback.id)).where(Feedback.restaurant_id == restaurant_id, Feedback.type == 'service_request', Feedback.status.in_(OPEN_FEEDBACK_STATUSES))) or 0
    complaints_open = db.scalar(select(func.count(Feedback.id)).where(Feedback.restaurant_id == restaurant_id, Feedback.type != 'service_request', Feedback.status.in_(OPEN_FEEDBACK_STATUSES))) or 0
    average_rating = db.scalar(select(func.avg(Feedback.rating)).where(Feedback.restaurant_id == restaurant_id, Feedback.rating != None, Feedback.type != 'service_request'))  # noqa: E711

    shortages_open = db.scalar(select(func.count(KitchenShortage.id)).where(KitchenShortage.restaurant_id == restaurant_id, KitchenShortage.status.in_(OPEN_SHORTAGE_STATUSES))) or 0
    shortages_critical = db.scalar(select(func.count(KitchenShortage.id)).where(KitchenShortage.restaurant_id == restaurant_id, KitchenShortage.status.in_(OPEN_SHORTAGE_STATUSES), KitchenShortage.severity == 'critical')) or 0
    latest_shortages = db.scalars(select(KitchenShortage).where(KitchenShortage.restaurant_id == restaurant_id).order_by(KitchenShortage.id.desc()).limit(5)).all()

    tables_total = db.scalar(select(func.count(RestaurantTable.id)).where(RestaurantTable.restaurant_id == restaurant_id)) or 0
    active_tables = db.scalar(select(func.count(RestaurantTable.id)).where(RestaurantTable.restaurant_id == restaurant_id, RestaurantTable.is_active == True)) or 0  # noqa: E712
    staff_count = db.scalar(select(func.count(User.id)).where(User.restaurant_id == restaurant_id, User.is_active == True)) or 0  # noqa: E712

    top_products = db.execute(
        select(
            OrderItem.product_id,
            OrderItem.product_name_snapshot,
            func.coalesce(func.sum(OrderItem.quantity), 0).label('qty'),
            func.coalesce(func.sum(OrderItem.total_price), 0).label('total'),
            func.count(distinct(Order.id)).label('orders_count'),
        )
        .join(Order, Order.id == OrderItem.order_id)
        .where(Order.restaurant_id == restaurant_id, Order.created_at >= start, Order.created_at <= end, ~Order.status.in_(INVALID_REVENUE_STATUSES))
        .group_by(OrderItem.product_id, OrderItem.product_name_snapshot)
        .order_by(desc('qty'))
        .limit(5)
    ).all()

    restaurant = current_user.restaurant
    policy = get_subscription_policy(db, restaurant) if restaurant else None

    return {
        'generated_at': datetime.now(timezone.utc).isoformat(),
        'operations': {
            'orders_today': int(orders_today),
            'revenue_today': money(revenue_today),
            'active_orders': len(active_orders),
            'overdue_orders': len(overdue_orders),
            'delivered_today': int(delivered_today),
            'cancelled_today': int(cancelled_today),
            'cancellation_rate': percent(int(cancelled_today), int(orders_today)),
            'average_order': money(average_order),
        },
        'service': {
            'open_service_requests': int(service_requests_open),
            'open_complaints': int(complaints_open),
            'average_rating': round(float(average_rating), 2) if average_rating is not None else None,
        },
        'menu_quality': {
            'score': int(menu_score),
            'categories_total': int(categories_total),
            'categories_active': int(categories_active),
            'categories_without_image': int(categories_without_image),
            'empty_categories': len(empty_categories),
            'products_total': int(products_total),
            'products_available': int(products_available),
            'products_unavailable': int(products_unavailable),
            'products_without_image': int(products_without_image),
            'products_without_description': int(products_without_description),
            'products_without_english': int(products_without_english),
            'products_without_preparation': int(products_without_preparation),
            'products_without_station': int(products_without_station),
            'featured_products': int(featured_products),
        },
        'inventory': {
            'open_shortages': int(shortages_open),
            'critical_shortages': int(shortages_critical),
            'latest_shortages': [
                {
                    'id': item.id,
                    'item_name': item.item_name,
                    'category': item.category,
                    'unit': item.unit,
                    'current_quantity': str(item.current_quantity) if item.current_quantity is not None else None,
                    'severity': item.severity,
                    'status': item.status,
                    'created_at': item.created_at,
                }
                for item in latest_shortages
            ],
        },
        'resources': {
            'tables_total': int(tables_total),
            'active_tables': int(active_tables),
            'staff_count': int(staff_count),
        },
        'subscription': {
            'status': policy.status if policy else 'trial',
            'is_active': bool(policy.is_active) if policy else True,
            'is_expired': bool(policy.is_expired) if policy else False,
            'days_remaining': policy.days_remaining if policy else None,
            'plan_name_ar': policy.plan.name_ar if policy and policy.plan else None,
            'plan_name_en': policy.plan.name_en if policy and policy.plan else None,
        },
        'top_products': [
            {
                'product_id': product_id,
                'name': name,
                'quantity': int(qty or 0),
                'orders_count': int(orders_count or 0),
                'sales_total': money(total or 0),
            }
            for product_id, name, qty, total, orders_count in top_products
        ],
        'recommendations': build_recommendations(
            menu_score=int(menu_score),
            overdue_count=len(overdue_orders),
            critical_shortages=int(shortages_critical),
            open_complaints=int(complaints_open),
            missing_images=int(products_without_image),
            missing_preparation=int(products_without_preparation),
            subscription_expired=bool(policy.is_expired) if policy else False,
        ),
    }
