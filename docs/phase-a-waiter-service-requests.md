# Phase A — Waiter & Table Service Requests

## Goal
Move the project from a simple QR ordering flow toward an in-house service operations platform for premium restaurants.

## Implemented

### Public menu
- Added quick table service buttons:
  - Call waiter
  - Ask for water
  - Ask for napkins
  - Clean table
  - Ask for bill
- Service requests use the secure table QR token when available.
- The table number is attached automatically.
- Success/error feedback is shown directly in the public menu.

### Backend
- Added service request support using the existing feedback inbox model with new fields:
  - `type`
  - `service_code`
  - `priority`
- Added public endpoint:
  - `POST /api/v1/public/service-requests`
- Added restaurant operations endpoints:
  - `GET /api/v1/restaurant/service-requests`
  - `PUT /api/v1/restaurant/service-requests/{request_id}`
- Added lightweight schema updates for existing databases.
- Realtime broadcast is sent when a service request is created or updated.

### Waiter / reception operations screen
- Added a table-service requests panel to `/orders` for waiter and reception roles.
- Active requests are displayed before the order table.
- Staff can mark requests as:
  - In review
  - Served / resolved

## Next implementation step
Phase B should improve the kitchen screen:
- Kitchen stations
- Preparation timers
- All-day item totals
- Material shortage reporting
- Delay reasons
