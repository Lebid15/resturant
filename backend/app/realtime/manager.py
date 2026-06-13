from collections import defaultdict
from fastapi import WebSocket


class ConnectionManager:
    def __init__(self) -> None:
        self.active_connections: dict[int, list[WebSocket]] = defaultdict(list)

    async def connect(self, restaurant_id: int, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active_connections[restaurant_id].append(websocket)

    def disconnect(self, restaurant_id: int, websocket: WebSocket) -> None:
        if websocket in self.active_connections.get(restaurant_id, []):
            self.active_connections[restaurant_id].remove(websocket)

    async def broadcast_to_restaurant(self, restaurant_id: int, message: dict) -> None:
        dead: list[WebSocket] = []
        for websocket in self.active_connections.get(restaurant_id, []):
            try:
                await websocket.send_json(message)
            except Exception:
                dead.append(websocket)
        for websocket in dead:
            self.disconnect(restaurant_id, websocket)


manager = ConnectionManager()
