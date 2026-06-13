from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.core.permissions import ORDER_ROLES, UserRole
from app.core.security import decode_token
from app.db.session import SessionLocal
from app.models.restaurant import Restaurant
from app.models.user import User
from app.realtime.manager import manager

router = APIRouter()
WS_POLICY_VIOLATION = 1008


def _extract_token(websocket: WebSocket) -> str | None:
    token = websocket.query_params.get('token') or websocket.query_params.get('access_token')
    if token:
        return token.strip()

    authorization = websocket.headers.get('authorization')
    if authorization and authorization.lower().startswith('bearer '):
        return authorization.split(' ', 1)[1].strip()

    # Optional support for non-browser clients that pass the token through
    # Sec-WebSocket-Protocol as: Bearer,<token> or bearer,<token>.
    protocol = websocket.headers.get('sec-websocket-protocol')
    if protocol:
        parts = [part.strip() for part in protocol.split(',')]
        for index, part in enumerate(parts):
            if part.lower() == 'bearer' and index + 1 < len(parts):
                return parts[index + 1]
    return None


def _is_authorized_for_restaurant(user: User, restaurant_id: int, restaurant: Restaurant | None) -> bool:
    if not user.is_active:
        return False
    if not restaurant or not restaurant.is_active:
        return False
    if user.role == UserRole.PLATFORM_ADMIN.value:
        return True
    if user.role not in {role.value for role in ORDER_ROLES}:
        return False
    return user.restaurant_id == restaurant_id


def _authenticate_websocket_user(websocket: WebSocket, restaurant_id: int) -> User | None:
    token = _extract_token(websocket)
    if not token:
        return None

    payload = decode_token(token)
    if not payload or 'sub' not in payload:
        return None

    try:
        user_id = int(payload['sub'])
    except (TypeError, ValueError):
        return None

    db = SessionLocal()
    try:
        user = db.get(User, user_id)
        restaurant = db.get(Restaurant, restaurant_id)
        if not user or not _is_authorized_for_restaurant(user, restaurant_id, restaurant):
            return None
        return user
    finally:
        db.close()


@router.websocket('/restaurants/{restaurant_id}/orders')
async def orders_websocket(websocket: WebSocket, restaurant_id: int):
    user = _authenticate_websocket_user(websocket, restaurant_id)
    if not user:
        await websocket.close(code=WS_POLICY_VIOLATION)
        return

    await manager.connect(restaurant_id, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(restaurant_id, websocket)
    except Exception:
        manager.disconnect(restaurant_id, websocket)
        raise
