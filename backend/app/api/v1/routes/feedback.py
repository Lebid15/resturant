from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.api.deps import require_feedback_access, require_order_access
from app.core.enums import FeedbackStatus, FeedbackType, ServiceRequestCode
from app.core.order_flow import RECEPTION_ROLES, WAITER_ROLES
from app.db.session import get_db
from app.models.feedback import Feedback
from app.models.order import Order
from app.models.user import User
from app.realtime.manager import manager
from app.schemas.feedback import FeedbackResponse, FeedbackStaffCreate, FeedbackUpdate
from app.services.audit import write_audit_log

router = APIRouter()


def ensure_service_request_actor(current_user: User) -> None:
    if current_user.role not in (RECEPTION_ROLES | WAITER_ROLES):
        raise HTTPException(status_code=403, detail='Only reception or waiter can handle service requests')


def load_service_request(db: Session, request_id: int, current_user: User) -> Feedback:
    request = db.get(Feedback, request_id)
    if not request or request.restaurant_id != current_user.restaurant_id or request.type != FeedbackType.SERVICE_REQUEST.value:
        raise HTTPException(status_code=404, detail='Service request not found')
    return request


@router.get('/feedback', response_model=list[FeedbackResponse])
def list_feedback(status: str | None = None, type: str | None = FeedbackType.COMPLAINT.value, db: Session = Depends(get_db), current_user: User = Depends(require_feedback_access)):
    stmt = select(Feedback).where(Feedback.restaurant_id == current_user.restaurant_id).order_by(Feedback.id.desc()).limit(300)
    if type:
        stmt = stmt.where(Feedback.type == type)
    if status:
        stmt = stmt.where(Feedback.status == status)
    return list(db.scalars(stmt))


@router.post('/feedback', response_model=FeedbackResponse)
def create_staff_feedback(payload: FeedbackStaffCreate, db: Session = Depends(get_db), current_user: User = Depends(require_feedback_access)):
    order_id = None
    if payload.order_number:
        order = db.scalar(select(Order).where(Order.restaurant_id == current_user.restaurant_id, Order.order_number == payload.order_number))
        if not order:
            raise HTTPException(status_code=404, detail='Order not found')
        order_id = order.id
    feedback = Feedback(
        restaurant_id=current_user.restaurant_id,
        order_id=order_id,
        table_number=payload.table_number,
        customer_name=payload.customer_name,
        customer_phone=payload.customer_phone,
        rating=payload.rating,
        type=payload.type,
        service_code=payload.service_code,
        priority=payload.priority,
        message=payload.message,
        internal_note=payload.internal_note,
    )
    db.add(feedback)
    db.flush()
    write_audit_log(db, action='feedback.created', current_user=current_user, entity_type='feedback', entity_id=feedback.id)
    db.commit()
    db.refresh(feedback)
    return feedback


@router.put('/feedback/{feedback_id}', response_model=FeedbackResponse)
def update_feedback(feedback_id: int, payload: FeedbackUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_feedback_access)):
    feedback = db.get(Feedback, feedback_id)
    if not feedback or feedback.restaurant_id != current_user.restaurant_id:
        raise HTTPException(status_code=404, detail='Feedback not found')
    data = payload.model_dump(exclude_unset=True)
    if 'status' in data and data['status'] not in {status.value for status in FeedbackStatus}:
        raise HTTPException(status_code=400, detail='Invalid feedback status')
    for field, value in data.items():
        setattr(feedback, field, value)
    write_audit_log(db, action='feedback.updated', current_user=current_user, entity_type='feedback', entity_id=feedback.id, metadata=data)
    db.commit()
    db.refresh(feedback)
    return feedback



@router.get('/service-requests', response_model=list[FeedbackResponse])
def list_service_requests(status: str | None = None, db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    ensure_service_request_actor(current_user)
    stmt = (
        select(Feedback)
        .where(Feedback.restaurant_id == current_user.restaurant_id, Feedback.type == FeedbackType.SERVICE_REQUEST.value)
        .order_by(Feedback.status.asc(), Feedback.id.desc())
        .limit(300)
    )
    if status:
        stmt = stmt.where(Feedback.status == status)
    return list(db.scalars(stmt))


@router.put('/service-requests/{request_id}', response_model=FeedbackResponse)
async def update_service_request(request_id: int, payload: FeedbackUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    ensure_service_request_actor(current_user)
    request = db.get(Feedback, request_id)
    if not request or request.restaurant_id != current_user.restaurant_id or request.type != FeedbackType.SERVICE_REQUEST.value:
        raise HTTPException(status_code=404, detail='Service request not found')
    data = payload.model_dump(exclude_unset=True)
    if 'status' in data and data['status'] not in {status.value for status in FeedbackStatus}:
        raise HTTPException(status_code=400, detail='Invalid service request status')
    for field, value in data.items():
        setattr(request, field, value)
    write_audit_log(db, action='service_request.updated', current_user=current_user, entity_type='feedback', entity_id=request.id, metadata=data)
    db.commit()
    db.refresh(request)
    await manager.broadcast_to_restaurant(current_user.restaurant_id, {
        'type': 'service_request_updated',
        'request_id': request.id,
        'status': request.status,
        'service_code': request.service_code,
        'table_number': request.table_number,
    })
    return request


@router.post('/service-requests/{request_id}/claim', response_model=FeedbackResponse)
async def claim_service_request(request_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    ensure_service_request_actor(current_user)
    request = load_service_request(db, request_id, current_user)
    if request.status in {FeedbackStatus.RESOLVED.value, FeedbackStatus.ARCHIVED.value}:
        raise HTTPException(status_code=400, detail='Completed service requests cannot be claimed')
    if request.assigned_to_user_id and request.assigned_to_user_id != current_user.id:
        raise HTTPException(status_code=409, detail='This service request is already claimed by another staff member')
    request.assigned_to_user_id = current_user.id
    request.assigned_at = request.assigned_at or datetime.now(timezone.utc)
    request.status = FeedbackStatus.IN_REVIEW.value
    write_audit_log(db, action='service_request.claimed', current_user=current_user, entity_type='feedback', entity_id=request.id, metadata={'table_number': request.table_number, 'service_code': request.service_code})
    db.commit()
    db.refresh(request)
    await manager.broadcast_to_restaurant(current_user.restaurant_id, {'type': 'service_request_updated', 'request_id': request.id, 'status': request.status, 'assigned_to_user_id': current_user.id})
    return request


@router.post('/service-requests/{request_id}/complete', response_model=FeedbackResponse)
async def complete_service_request(request_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_order_access)):
    ensure_service_request_actor(current_user)
    request = load_service_request(db, request_id, current_user)
    if request.assigned_to_user_id and request.assigned_to_user_id != current_user.id and current_user.role in WAITER_ROLES:
        raise HTTPException(status_code=409, detail='This service request is assigned to another waiter')
    if not request.assigned_to_user_id:
        request.assigned_to_user_id = current_user.id
        request.assigned_at = datetime.now(timezone.utc)
    request.completed_by_user_id = current_user.id
    request.completed_at = datetime.now(timezone.utc)
    request.status = FeedbackStatus.RESOLVED.value
    write_audit_log(db, action='service_request.completed', current_user=current_user, entity_type='feedback', entity_id=request.id, metadata={'table_number': request.table_number, 'service_code': request.service_code})
    db.commit()
    db.refresh(request)
    await manager.broadcast_to_restaurant(current_user.restaurant_id, {'type': 'service_request_updated', 'request_id': request.id, 'status': request.status, 'completed_by_user_id': current_user.id})
    return request
