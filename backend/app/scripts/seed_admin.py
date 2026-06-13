from datetime import date, timedelta
from sqlalchemy import select
from app.core.permissions import UserRole
from app.core.security import get_password_hash
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models import Plan, Restaurant, Subscription, User
from app.services.tables import ensure_restaurant_tables
from app.services.default_menu import seed_default_menu
from app.services.platform_settings import AI_IMAGE_GENERATION_ENABLED, set_bool_setting
from app.core.config import settings


def main() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        admin = db.scalar(select(User).where(User.username == 'admin'))
        if not admin:
            admin = User(
                restaurant_id=None,
                name='Platform Admin',
                username='admin',
                password_hash=get_password_hash('admin123456'),
                role=UserRole.PLATFORM_ADMIN.value,
                is_active=True,
            )
            db.add(admin)

        plans = [
            ('الباقة الأساسية', 'Basic', 25, 30, 'منيو إلكتروني + QR + إدارة أقسام وأصناف', 100, 3),
            ('الباقة الاحترافية', 'Professional', 50, 30, 'طلبات داخلية + موظفين + تقارير + WebSocket', 500, 10),
            ('باقة VIP', 'VIP', 100, 30, 'كل الميزات + مطاعم فاخرة + دعم خاص + تقارير متقدمة', 2000, 30),
        ]
        plan_by_name = {}
        for name_ar, name_en, price, duration, features, max_products, max_staff in plans:
            plan = db.scalar(select(Plan).where(Plan.name_ar == name_ar))
            if not plan:
                plan = Plan(
                    name_ar=name_ar,
                    name_en=name_en,
                    price=price,
                    duration_days=duration,
                    features=features,
                    max_products=max_products,
                    max_staff=max_staff,
                    is_active=True,
                )
                db.add(plan)
                db.flush()
            plan_by_name[name_ar] = plan

        demo = db.scalar(select(Restaurant).where(Restaurant.slug == 'demo'))
        if not demo:
            demo = Restaurant(
                name='مطعم تجريبي فاخر',
                slug='demo',
                phone='0999999999',
                city='الرقة',
                country='سوريا',
                description='مطعم تجريبي لاختبار المنيو والطلبات الداخلية.',
                tables_count=12,
                currency='SYP',
                subscription_status='active',
                is_active=True,
                is_open=True,
                allow_public_orders=True,
            )
            db.add(demo)
            db.flush()
        else:
            demo.name = demo.name or 'مطعم تجريبي فاخر'
            demo.tables_count = demo.tables_count or 12
            demo.currency = demo.currency or 'SYP'
            demo.subscription_status = 'active'
            demo.is_active = True
            demo.is_open = True
            demo.allow_public_orders = True
            db.flush()

        ensure_restaurant_tables(db, demo.id, demo.tables_count or 12)

        owner = db.scalar(select(User).where(User.username == 'owner'))
        if not owner:
            db.add(User(
                restaurant_id=demo.id,
                name='Demo Owner',
                username='owner',
                password_hash=get_password_hash('owner123456'),
                role=UserRole.RESTAURANT_OWNER.value,
                is_active=True,
            ))
        else:
            owner.restaurant_id = demo.id
            owner.role = UserRole.RESTAURANT_OWNER.value
            owner.is_active = True

        orders_user = db.scalar(select(User).where(User.username == 'orders'))
        if not orders_user:
            db.add(User(
                restaurant_id=demo.id,
                name='Orders Staff',
                username='orders',
                password_hash=get_password_hash('orders123456'),
                role=UserRole.ORDERS_STAFF.value,
                is_active=True,
            ))
        else:
            orders_user.restaurant_id = demo.id
            orders_user.role = UserRole.ORDERS_STAFF.value
            orders_user.is_active = True


        waiter_user = db.scalar(select(User).where(User.username == 'waiter'))
        if not waiter_user:
            db.add(User(
                restaurant_id=demo.id,
                name='Demo Waiter',
                username='waiter',
                password_hash=get_password_hash('waiter123456'),
                role=UserRole.WAITER.value,
                is_active=True,
            ))
        else:
            waiter_user.restaurant_id = demo.id
            waiter_user.role = UserRole.WAITER.value
            waiter_user.is_active = True

        professional = plan_by_name.get('الباقة الاحترافية')
        has_subscription = db.scalar(select(Subscription).where(Subscription.restaurant_id == demo.id))
        if professional and not has_subscription:
            db.add(Subscription(
                restaurant_id=demo.id,
                plan_id=professional.id,
                start_date=date.today(),
                end_date=date.today() + timedelta(days=30),
                status='active',
            ))

        set_bool_setting(db, AI_IMAGE_GENERATION_ENABLED, settings.AI_IMAGE_GENERATION_ENABLED)

        db.commit()
        default_menu_result = seed_default_menu(db, demo.id)
        db.commit()
        print('Seed completed.')
        print(f'Demo menu: {default_menu_result}')
        print('Platform admin: admin / admin123456')
        print('Demo owner: owner / owner123456')
        print('Demo orders staff: orders / orders123456')
        print('Demo waiter: waiter / waiter123456')
    finally:
        db.close()


if __name__ == '__main__':
    main()
