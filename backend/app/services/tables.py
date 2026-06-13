from uuid import uuid4
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.restaurant import RestaurantTable


def ensure_restaurant_tables(db: Session, restaurant_id: int, tables_count: int) -> None:
    existing_numbers = set(
        db.scalars(select(RestaurantTable.number).where(RestaurantTable.restaurant_id == restaurant_id)).all()
    )
    for number in range(1, max(1, tables_count) + 1):
        if number not in existing_numbers:
            db.add(
                RestaurantTable(
                    restaurant_id=restaurant_id,
                    number=number,
                    name=f'طاولة {number}',
                    seats=4,
                    qr_token=uuid4().hex,
                    is_active=True,
                    is_reserved=False,
                )
            )
