from __future__ import annotations

import csv
import io
from datetime import date, datetime, time, timezone
from decimal import Decimal
from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy import desc, distinct, func, select
from sqlalchemy.orm import Session, selectinload
from app.api.deps import require_reports_access
from app.db.session import get_db
from app.models.feedback import Feedback
from app.models.menu import Category, Product
from app.models.order import Order, OrderItem
from app.models.user import User

router = APIRouter()

INVALID_REVENUE_STATUSES = ('cancelled',)


def range_bounds(date_from: date | None, date_to: date | None) -> tuple[datetime, datetime]:
    today = datetime.now(timezone.utc).date()
    start_date = date_from or today
    end_date = date_to or today
    start = datetime.combine(start_date, time.min, tzinfo=timezone.utc)
    end = datetime.combine(end_date, time.max, tzinfo=timezone.utc)
    return start, end


def money(value: object) -> str:
    if value is None:
        return '0.00'
    return str(Decimal(value).quantize(Decimal('0.01')))


def base_filters(restaurant_id: int, start: datetime, end: datetime):
    return [Order.restaurant_id == restaurant_id, Order.created_at >= start, Order.created_at <= end]


@router.get('/today')
def today_report(db: Session = Depends(get_db), current_user: User = Depends(require_reports_access)):
    start, end = range_bounds(None, None)
    return sales_report(start_date=start.date(), end_date=end.date(), db=db, current_user=current_user)


@router.get('/summary')
def report_summary(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_reports_access),
):
    return sales_report(start_date=start_date, end_date=end_date, db=db, current_user=current_user)


@router.get('/sales')
def sales_report(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_reports_access),
):
    start, end = range_bounds(start_date, end_date)
    base = base_filters(current_user.restaurant_id, start, end)
    revenue_base = [*base, ~Order.status.in_(INVALID_REVENUE_STATUSES)]

    orders_count = db.scalar(select(func.count(Order.id)).where(*base)) or 0
    active_count = db.scalar(select(func.count(Order.id)).where(*revenue_base)) or 0
    completed_count = db.scalar(select(func.count(Order.id)).where(*base, Order.status == 'delivered')) or 0
    cancelled_count = db.scalar(select(func.count(Order.id)).where(*base, Order.status.in_(INVALID_REVENUE_STATUSES))) or 0
    sales_total = db.scalar(select(func.coalesce(func.sum(Order.total), 0)).where(*revenue_base)) or 0
    subtotal = db.scalar(select(func.coalesce(func.sum(Order.subtotal), 0)).where(*revenue_base)) or 0
    service_amount = db.scalar(select(func.coalesce(func.sum(Order.service_amount), 0)).where(*revenue_base)) or 0
    tax_amount = db.scalar(select(func.coalesce(func.sum(Order.tax_amount), 0)).where(*revenue_base)) or 0
    discount_amount = db.scalar(select(func.coalesce(func.sum(Order.discount_amount), 0)).where(*revenue_base)) or 0
    average_order = (Decimal(sales_total) / Decimal(active_count)) if active_count else Decimal('0')

    status_rows = db.execute(select(Order.status, func.count(Order.id)).where(*base).group_by(Order.status)).all()
    table_rows = db.execute(
        select(Order.table_number, func.count(Order.id), func.coalesce(func.sum(Order.total), 0))
        .where(*revenue_base)
        .group_by(Order.table_number)
        .order_by(desc(func.coalesce(func.sum(Order.total), 0)))
        .limit(20)
    ).all()

    latest_rows = db.scalars(
        select(Order)
        .where(*base)
        .order_by(Order.id.desc())
        .limit(10)
    ).all()

    return {
        'date_from': start.date().isoformat(),
        'date_to': end.date().isoformat(),
        'orders_count': orders_count,
        'active_count': active_count,
        'completed_count': completed_count,
        'cancelled_count': cancelled_count,
        'sales_total': money(sales_total),
        'subtotal': money(subtotal),
        'service_amount': money(service_amount),
        'tax_amount': money(tax_amount),
        'discount_amount': money(discount_amount),
        'average_order': money(average_order),
        'statuses': {status: count for status, count in status_rows},
        'tables': [
            {'table_number': number, 'orders_count': count, 'sales_total': money(total)}
            for number, count, total in table_rows
        ],
        'latest_orders': [
            {
                'id': order.id,
                'order_number': order.order_number,
                'table_number': order.table_number,
                'status': order.status,
                'total': money(order.total),
                'created_at': order.created_at,
            }
            for order in latest_rows
        ],
    }


@router.get('/top-products')
def top_products(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_reports_access),
):
    start, end = range_bounds(start_date, end_date)
    rows = db.execute(
        select(
            OrderItem.product_id,
            OrderItem.product_name_snapshot,
            func.coalesce(func.sum(OrderItem.quantity), 0).label('qty'),
            func.coalesce(func.sum(OrderItem.total_price), 0).label('total'),
            func.count(distinct(Order.id)).label('orders_count'),
        )
        .join(Order, Order.id == OrderItem.order_id)
        .where(
            Order.restaurant_id == current_user.restaurant_id,
            Order.created_at >= start,
            Order.created_at <= end,
            ~Order.status.in_(INVALID_REVENUE_STATUSES),
        )
        .group_by(OrderItem.product_id, OrderItem.product_name_snapshot)
        .order_by(desc('qty'))
        .limit(limit)
    ).all()
    return [
        {
            'product_id': product_id,
            'name': name,
            'quantity': int(qty or 0),
            'orders_count': int(orders_count or 0),
            'sales_total': money(total or 0),
        }
        for product_id, name, qty, total, orders_count in rows
    ]


@router.get('/categories')
def category_sales(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_reports_access),
):
    start, end = range_bounds(start_date, end_date)
    rows = db.execute(
        select(
            Category.id,
            Category.name_ar,
            Category.name_en,
            func.coalesce(func.sum(OrderItem.quantity), 0).label('qty'),
            func.coalesce(func.sum(OrderItem.total_price), 0).label('total'),
            func.count(distinct(Order.id)).label('orders_count'),
        )
        .join(Product, Product.category_id == Category.id)
        .join(OrderItem, OrderItem.product_id == Product.id)
        .join(Order, Order.id == OrderItem.order_id)
        .where(
            Category.restaurant_id == current_user.restaurant_id,
            Order.restaurant_id == current_user.restaurant_id,
            Order.created_at >= start,
            Order.created_at <= end,
            ~Order.status.in_(INVALID_REVENUE_STATUSES),
        )
        .group_by(Category.id, Category.name_ar, Category.name_en)
        .order_by(desc('total'))
    ).all()
    return [
        {
            'category_id': category_id,
            'name_ar': name_ar,
            'name_en': name_en,
            'quantity': int(qty or 0),
            'orders_count': int(orders_count or 0),
            'sales_total': money(total or 0),
        }
        for category_id, name_ar, name_en, qty, total, orders_count in rows
    ]


@router.get('/hourly')
def hourly_sales(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_reports_access),
):
    start, end = range_bounds(start_date, end_date)
    hour_expr = func.extract('hour', Order.created_at)
    rows = db.execute(
        select(
            hour_expr.label('hour'),
            func.count(Order.id).label('orders_count'),
            func.coalesce(func.sum(Order.total), 0).label('total'),
        )
        .where(
            Order.restaurant_id == current_user.restaurant_id,
            Order.created_at >= start,
            Order.created_at <= end,
            ~Order.status.in_(INVALID_REVENUE_STATUSES),
        )
        .group_by(hour_expr)
        .order_by(hour_expr)
    ).all()
    by_hour = {int(hour): {'hour': int(hour), 'orders_count': int(count or 0), 'sales_total': money(total or 0)} for hour, count, total in rows}
    return [by_hour.get(hour, {'hour': hour, 'orders_count': 0, 'sales_total': '0.00'}) for hour in range(24)]


@router.get('/daily')
def daily_sales(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_reports_access),
):
    start, end = range_bounds(start_date, end_date)
    day_expr = func.date(Order.created_at)
    rows = db.execute(
        select(
            day_expr.label('day'),
            func.count(Order.id).label('orders_count'),
            func.coalesce(func.sum(Order.total), 0).label('total'),
        )
        .where(
            Order.restaurant_id == current_user.restaurant_id,
            Order.created_at >= start,
            Order.created_at <= end,
            ~Order.status.in_(INVALID_REVENUE_STATUSES),
        )
        .group_by(day_expr)
        .order_by(day_expr)
    ).all()
    return [
        {'date': str(day), 'orders_count': int(count or 0), 'sales_total': money(total or 0)}
        for day, count, total in rows
    ]


@router.get('/orders-export')
def export_orders_csv(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_reports_access),
):
    start, end = range_bounds(start_date, end_date)
    orders = db.scalars(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.options))
        .where(*base_filters(current_user.restaurant_id, start, end))
        .order_by(Order.id.desc())
    ).all()

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(['order_number', 'date_time', 'table_number', 'status', 'items_count', 'subtotal', 'service', 'tax', 'discount', 'total', 'customer_note'])
    for order in orders:
        writer.writerow([
            order.order_number,
            order.created_at.isoformat(),
            order.table_number,
            order.status,
            len(order.items or []),
            money(order.subtotal),
            money(order.service_amount),
            money(order.tax_amount),
            money(order.discount_amount),
            money(order.total),
            order.customer_note or '',
        ])
    filename = f'orders-{start.date().isoformat()}-{end.date().isoformat()}.csv'
    return Response(
        content='\ufeff' + buffer.getvalue(),
        media_type='text/csv; charset=utf-8',
        headers={'Content-Disposition': f'attachment; filename="{filename}"'},
    )


def _minutes_between(start_dt: datetime | None, end_dt: datetime | None) -> float | None:
    if not start_dt or not end_dt:
        return None
    if start_dt.tzinfo is None:
        start_dt = start_dt.replace(tzinfo=timezone.utc)
    if end_dt.tzinfo is None:
        end_dt = end_dt.replace(tzinfo=timezone.utc)
    return max(0.0, (end_dt - start_dt).total_seconds() / 60)


def _avg(values: list[float]) -> float:
    return round(sum(values) / len(values), 1) if values else 0.0


def _max(values: list[float]) -> float:
    return round(max(values), 1) if values else 0.0


def _min(values: list[float]) -> float:
    return round(min(values), 1) if values else 0.0


def _initial_staff_row(user: User | None) -> dict[str, object]:
    return {
        'user_id': user.id if user else None,
        'name': user.name if user else 'System',
        'role': user.role if user else 'system',
        'accepted_count': 0,
        'sent_to_kitchen_count': 0,
        'prepared_count': 0,
        'delivered_count': 0,
        'cancelled_count': 0,
        'actions_count': 0,
    }


@router.get('/performance')
def performance_report(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_reports_access),
):
    start, end = range_bounds(start_date, end_date)
    now = datetime.now(timezone.utc)
    orders = list(db.scalars(
        select(Order)
        .options(selectinload(Order.status_history))
        .where(*base_filters(current_user.restaurant_id, start, end))
        .order_by(Order.created_at.desc())
    ))

    user_ids: set[int] = set()
    for order in orders:
        for value in [order.accepted_by_user_id, order.sent_to_kitchen_by_user_id, order.cancelled_by_user_id]:
            if value:
                user_ids.add(value)
        for history in order.status_history or []:
            if history.user_id:
                user_ids.add(history.user_id)

    users = {user.id: user for user in db.scalars(select(User).where(User.id.in_(user_ids))).all()} if user_ids else {}
    staff: dict[int | str, dict[str, object]] = {}

    def add_action(user_id: int | None, key: str) -> None:
        row_key: int | str = user_id if user_id is not None else 'system'
        if row_key not in staff:
            staff[row_key] = _initial_staff_row(users.get(user_id) if user_id else None)
        staff[row_key][key] = int(staff[row_key][key]) + 1
        staff[row_key]['actions_count'] = int(staff[row_key]['actions_count']) + 1

    accept_minutes: list[float] = []
    kitchen_minutes: list[float] = []
    waiter_minutes: list[float] = []
    total_minutes: list[float] = []
    overdue_count = 0
    delayed_orders: list[dict[str, object]] = []
    cancellation_reasons: dict[str, int] = {}

    for order in orders:
        if order.accepted_by_user_id:
            add_action(order.accepted_by_user_id, 'accepted_count')
        if order.sent_to_kitchen_by_user_id:
            add_action(order.sent_to_kitchen_by_user_id, 'sent_to_kitchen_count')
        if order.cancelled_by_user_id:
            add_action(order.cancelled_by_user_id, 'cancelled_count')
        if order.cancellation_reason:
            reason = order.cancellation_reason.strip() or 'غير محدد'
            cancellation_reasons[reason] = cancellation_reasons.get(reason, 0) + 1

        accept_delta = _minutes_between(order.created_at, order.accepted_at)
        if accept_delta is not None:
            accept_minutes.append(accept_delta)

        kitchen_end = order.prepared_at
        kitchen_delta = _minutes_between(order.sent_to_kitchen_at, kitchen_end)
        if kitchen_delta is not None:
            kitchen_minutes.append(kitchen_delta)

        waiter_delta = _minutes_between(order.prepared_at, order.delivered_at)
        if waiter_delta is not None:
            waiter_minutes.append(waiter_delta)

        total_delta = _minutes_between(order.created_at, order.delivered_at)
        if total_delta is not None:
            total_minutes.append(total_delta)

        expected = order.estimated_preparation_minutes or 20
        active_kitchen_minutes = _minutes_between(order.sent_to_kitchen_at, order.prepared_at or now)
        if order.sent_to_kitchen_at and active_kitchen_minutes is not None and active_kitchen_minutes > expected:
            overdue_count += 1
            delayed_orders.append({
                'order_id': order.id,
                'order_number': order.order_number,
                'table_number': order.table_number,
                'status': order.status,
                'delay_minutes': round(active_kitchen_minutes - expected, 1),
                'elapsed_minutes': round(active_kitchen_minutes, 1),
                'expected_minutes': expected,
                'created_at': order.created_at,
            })

        for history in order.status_history or []:
            if history.to_status == 'ready':
                add_action(history.user_id, 'prepared_count')
            elif history.to_status == 'delivered':
                add_action(history.user_id, 'delivered_count')
            elif history.to_status == 'cancelled':
                add_action(history.user_id, 'cancelled_count')

    staff_rows = sorted(staff.values(), key=lambda row: int(row['actions_count']), reverse=True)
    cancellation_rows = [
        {'reason': reason, 'count': count}
        for reason, count in sorted(cancellation_reasons.items(), key=lambda item: item[1], reverse=True)
    ]

    return {
        'date_from': start.date().isoformat(),
        'date_to': end.date().isoformat(),
        'summary': {
            'orders_count': len(orders),
            'sent_to_kitchen_count': sum(1 for order in orders if order.sent_to_kitchen_at),
            'prepared_count': sum(1 for order in orders if order.prepared_at),
            'delivered_count': sum(1 for order in orders if order.delivered_at),
            'cancelled_count': sum(1 for order in orders if order.status == 'cancelled'),
            'overdue_count': overdue_count,
            'avg_accept_minutes': _avg(accept_minutes),
            'avg_kitchen_minutes': _avg(kitchen_minutes),
            'avg_waiter_minutes': _avg(waiter_minutes),
            'avg_total_minutes': _avg(total_minutes),
        },
        'kitchen_performance': {
            'prepared_count': len(kitchen_minutes),
            'average_minutes': _avg(kitchen_minutes),
            'fastest_minutes': _min(kitchen_minutes),
            'slowest_minutes': _max(kitchen_minutes),
            'overdue_count': overdue_count,
        },
        'waiter_performance': {
            'delivered_count': len(waiter_minutes),
            'average_minutes': _avg(waiter_minutes),
            'fastest_minutes': _min(waiter_minutes),
            'slowest_minutes': _max(waiter_minutes),
        },
        'staff_activity': staff_rows,
        'cancellation_reasons': cancellation_rows,
        'delayed_orders': delayed_orders[:20],
    }



def _percent(part: int | float, total: int | float) -> int:
    return int(round((float(part) / float(total)) * 100)) if total else 0


def _feedback_status_rows(items: list[Feedback]) -> list[dict[str, object]]:
    counts: dict[str, int] = {}
    for item in items:
        counts[item.status or 'unknown'] = counts.get(item.status or 'unknown', 0) + 1
    return [{'status': status, 'count': count} for status, count in sorted(counts.items(), key=lambda row: row[1], reverse=True)]


def _feedback_code_rows(items: list[Feedback]) -> list[dict[str, object]]:
    counts: dict[str, int] = {}
    for item in items:
        code = item.service_code or 'other'
        counts[code] = counts.get(code, 0) + 1
    return [{'code': code, 'count': count} for code, count in sorted(counts.items(), key=lambda row: row[1], reverse=True)]


def _feedback_priority_rows(items: list[Feedback]) -> list[dict[str, object]]:
    counts: dict[str, int] = {}
    for item in items:
        priority = item.priority or 'normal'
        counts[priority] = counts.get(priority, 0) + 1
    return [{'priority': priority, 'count': count} for priority, count in sorted(counts.items(), key=lambda row: row[1], reverse=True)]


def _top_feedback_tables(items: list[Feedback], limit: int = 10) -> list[dict[str, object]]:
    table_counts: dict[int, int] = {}
    for item in items:
        if item.table_number is None:
            continue
        table_counts[item.table_number] = table_counts.get(item.table_number, 0) + 1
    return [
        {'table_number': table, 'count': count}
        for table, count in sorted(table_counts.items(), key=lambda row: row[1], reverse=True)[:limit]
    ]


@router.get('/service-quality')
def service_quality_report(
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_reports_access),
):
    start, end = range_bounds(start_date, end_date)
    now = datetime.now(timezone.utc)

    orders = list(db.scalars(
        select(Order)
        .options(selectinload(Order.items))
        .where(*base_filters(current_user.restaurant_id, start, end))
        .order_by(Order.created_at.desc())
    ))
    feedback_items = list(db.scalars(
        select(Feedback)
        .where(
            Feedback.restaurant_id == current_user.restaurant_id,
            Feedback.created_at >= start,
            Feedback.created_at <= end,
        )
        .order_by(Feedback.created_at.desc())
    ))

    service_requests = [item for item in feedback_items if item.type == 'service_request']
    complaints = [item for item in feedback_items if item.type != 'service_request']
    open_statuses = {'new', 'in_review'}
    ratings = [item.rating for item in complaints if item.rating is not None]

    delayed_products: dict[str, dict[str, object]] = {}
    table_quality: dict[int, dict[str, object]] = {}

    def ensure_table(number: int) -> dict[str, object]:
        if number not in table_quality:
            table_quality[number] = {
                'table_number': number,
                'orders_count': 0,
                'delayed_orders_count': 0,
                'service_requests_count': 0,
                'complaints_count': 0,
                'ratings': [],
                'quality_score': 100,
            }
        return table_quality[number]

    for order in orders:
        table_row = ensure_table(order.table_number)
        table_row['orders_count'] = int(table_row['orders_count']) + 1
        expected = order.estimated_preparation_minutes or 20
        elapsed = _minutes_between(order.sent_to_kitchen_at, order.prepared_at or now)
        if order.sent_to_kitchen_at and elapsed is not None and elapsed > expected:
            delay = round(elapsed - expected, 1)
            table_row['delayed_orders_count'] = int(table_row['delayed_orders_count']) + 1
            for item in order.items or []:
                key = str(item.product_id or item.product_name_snapshot)
                if key not in delayed_products:
                    delayed_products[key] = {
                        'product_id': item.product_id,
                        'name': item.product_name_snapshot,
                        'quantity': 0,
                        'delayed_orders_count': 0,
                        'total_delay_minutes': 0.0,
                        'average_delay_minutes': 0.0,
                    }
                row = delayed_products[key]
                row['quantity'] = int(row['quantity']) + int(item.quantity or 0)
                row['delayed_orders_count'] = int(row['delayed_orders_count']) + 1
                row['total_delay_minutes'] = round(float(row['total_delay_minutes']) + delay, 1)

    for item in service_requests:
        if item.table_number is None:
            continue
        table_row = ensure_table(item.table_number)
        table_row['service_requests_count'] = int(table_row['service_requests_count']) + 1

    for item in complaints:
        if item.table_number is None:
            continue
        table_row = ensure_table(item.table_number)
        table_row['complaints_count'] = int(table_row['complaints_count']) + 1
        if item.rating is not None:
            table_row['ratings'].append(item.rating)

    delayed_product_rows = []
    for row in delayed_products.values():
        count = int(row['delayed_orders_count'])
        row['average_delay_minutes'] = round(float(row['total_delay_minutes']) / count, 1) if count else 0.0
        delayed_product_rows.append(row)
    delayed_product_rows.sort(key=lambda row: (int(row['delayed_orders_count']), float(row['total_delay_minutes'])), reverse=True)

    table_rows = []
    for table_row in table_quality.values():
        table_ratings = table_row.pop('ratings')
        avg_rating = round(sum(table_ratings) / len(table_ratings), 1) if table_ratings else None
        penalties = (
            int(table_row['delayed_orders_count']) * 8
            + int(table_row['service_requests_count']) * 4
            + int(table_row['complaints_count']) * 12
        )
        if avg_rating is not None:
            penalties += max(0, int(round((5 - avg_rating) * 8)))
        table_row['average_rating'] = avg_rating
        table_row['quality_score'] = max(0, min(100, 100 - penalties))
        table_rows.append(table_row)
    table_rows.sort(key=lambda row: (int(row['quality_score']), -int(row['orders_count'])))

    service_open = sum(1 for item in service_requests if item.status in open_statuses)
    complaint_open = sum(1 for item in complaints if item.status in open_statuses)
    delayed_order_count = sum(1 for row in table_rows for _ in range(int(row['delayed_orders_count'])))
    avg_rating = round(sum(ratings) / len(ratings), 1) if ratings else None

    quality_score = 100
    quality_score -= _percent(service_open, max(1, len(service_requests))) * 0.20
    quality_score -= _percent(complaint_open, max(1, len(complaints))) * 0.25
    quality_score -= _percent(delayed_order_count, max(1, len(orders))) * 0.30
    if avg_rating is not None:
        quality_score -= max(0, (5 - avg_rating) * 8)
    quality_score = max(0, min(100, int(round(quality_score))))

    return {
        'date_from': start.date().isoformat(),
        'date_to': end.date().isoformat(),
        'summary': {
            'quality_score': quality_score,
            'orders_count': len(orders),
            'delayed_orders_count': delayed_order_count,
            'service_requests_count': len(service_requests),
            'open_service_requests_count': service_open,
            'complaints_count': len(complaints),
            'open_complaints_count': complaint_open,
            'average_rating': avg_rating,
        },
        'service_requests': {
            'by_status': _feedback_status_rows(service_requests),
            'by_code': _feedback_code_rows(service_requests),
            'by_priority': _feedback_priority_rows(service_requests),
            'top_tables': _top_feedback_tables(service_requests),
        },
        'complaints': {
            'by_status': _feedback_status_rows(complaints),
            'top_tables': _top_feedback_tables(complaints),
            'latest': [
                {
                    'id': item.id,
                    'table_number': item.table_number,
                    'rating': item.rating,
                    'status': item.status,
                    'priority': item.priority,
                    'message': item.message,
                    'created_at': item.created_at,
                }
                for item in complaints[:10]
            ],
        },
        'delayed_products': delayed_product_rows[:15],
        'table_quality': table_rows[:15],
    }
