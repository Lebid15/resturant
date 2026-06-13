from datetime import date, timedelta
from sqlalchemy import select
from app.core.permissions import UserRole
from app.core.security import get_password_hash
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models import Plan, Restaurant, Subscription, User
from app.services.default_menu import seed_default_menu
from app.services.tables import ensure_restaurant_tables


def main() -> None:
    """Repair/create the demo restaurant used by /menu/demo without dropping data."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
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

        professional = db.scalar(select(Plan).where(Plan.name_ar == 'الباقة الاحترافية'))
        if professional:
            subscription = db.scalar(select(Subscription).where(Subscription.restaurant_id == demo.id))
            if not subscription:
                db.add(Subscription(
                    restaurant_id=demo.id,
                    plan_id=professional.id,
                    start_date=date.today(),
                    end_date=date.today() + timedelta(days=30),
                    status='active',
                ))

        db.commit()
        result = seed_default_menu(db, demo.id)
        db.commit()

        print('Demo restaurant repaired.')
        print(f'URL: /menu/{demo.slug}')
        print(f'Public API: /api/v1/public/restaurants/{demo.slug}/menu')
        print(f'Default menu result: {result}')
        print('Owner login: owner / owner123456')
        print('Orders login: orders / orders123456')
    finally:
        db.close()


if __name__ == '__main__':
    main()
