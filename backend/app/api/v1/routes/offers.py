from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.api.deps import require_restaurant_manager, require_restaurant_user
from app.db.session import get_db
from app.models.menu import Category, Product
from app.models.offer import Offer
from app.models.user import User
from app.schemas.offer import OfferCreate, OfferResponse, OfferUpdate
from app.services.audit import write_audit_log

router = APIRouter()


def ensure_offer(db: Session, offer_id: int, restaurant_id: int) -> Offer:
    offer = db.get(Offer, offer_id)
    if not offer or offer.restaurant_id != restaurant_id:
        raise HTTPException(status_code=404, detail='Offer not found')
    return offer


def validate_offer_targets(db: Session, restaurant_id: int, data: dict) -> None:
    target_product_id = data.get('target_product_id')
    target_category_id = data.get('target_category_id')
    offer_type = data.get('type')
    starts_at = data.get('starts_at')
    ends_at = data.get('ends_at')

    if starts_at and ends_at and ends_at < starts_at:
        raise HTTPException(status_code=400, detail='Offer end date must be after start date')

    if offer_type == 'product' and not target_product_id:
        raise HTTPException(status_code=400, detail='Product offer requires target_product_id')
    if offer_type == 'category' and not target_category_id:
        raise HTTPException(status_code=400, detail='Category offer requires target_category_id')

    if target_product_id:
        exists = db.scalar(select(Product.id).where(Product.id == target_product_id, Product.restaurant_id == restaurant_id))
        if not exists:
            raise HTTPException(status_code=400, detail='Invalid target product')
    if target_category_id:
        exists = db.scalar(select(Category.id).where(Category.id == target_category_id, Category.restaurant_id == restaurant_id))
        if not exists:
            raise HTTPException(status_code=400, detail='Invalid target category')


@router.get('/offers', response_model=list[OfferResponse])
def list_offers(active_only: bool = False, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_user)):
    stmt = select(Offer).where(Offer.restaurant_id == current_user.restaurant_id).order_by(Offer.sort_order, Offer.id.desc())
    if active_only:
        now = datetime.now(timezone.utc)
        stmt = stmt.where(Offer.is_active == True)  # noqa: E712
        stmt = stmt.where((Offer.starts_at == None) | (Offer.starts_at <= now))  # noqa: E711
        stmt = stmt.where((Offer.ends_at == None) | (Offer.ends_at >= now))  # noqa: E711
    return list(db.scalars(stmt))


@router.post('/offers', response_model=OfferResponse)
def create_offer(payload: OfferCreate, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    data = payload.model_dump()
    validate_offer_targets(db, current_user.restaurant_id, data)
    offer = Offer(restaurant_id=current_user.restaurant_id, **data)
    db.add(offer)
    db.flush()
    write_audit_log(db, action='offer.created', current_user=current_user, entity_type='offer', entity_id=offer.id, metadata=data)
    db.commit()
    db.refresh(offer)
    return offer


@router.put('/offers/{offer_id}', response_model=OfferResponse)
def update_offer(offer_id: int, payload: OfferUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    offer = ensure_offer(db, offer_id, current_user.restaurant_id)
    data = payload.model_dump(exclude_unset=True)
    merged = {
        'type': offer.type,
        'target_product_id': offer.target_product_id,
        'target_category_id': offer.target_category_id,
        'starts_at': offer.starts_at,
        'ends_at': offer.ends_at,
        **data,
    }
    validate_offer_targets(db, current_user.restaurant_id, merged)
    for field, value in data.items():
        setattr(offer, field, value)
    write_audit_log(db, action='offer.updated', current_user=current_user, entity_type='offer', entity_id=offer.id, metadata=data)
    db.commit()
    db.refresh(offer)
    return offer


@router.delete('/offers/{offer_id}')
def delete_offer(offer_id: int, hard: bool = False, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    offer = ensure_offer(db, offer_id, current_user.restaurant_id)
    if hard:
        db.delete(offer)
        action = 'offer.deleted'
    else:
        offer.is_active = False
        action = 'offer.deactivated'
    write_audit_log(db, action=action, current_user=current_user, entity_type='offer', entity_id=offer.id)
    db.commit()
    return {'message': 'Offer deleted' if hard else 'Offer deactivated'}
