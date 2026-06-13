# Phase C — Reception Control Center

This phase upgrades the reception/order intake workflow from a simple order list into an operational control center.

## Added backend fields

Orders now track:

- `accepted_at`
- `accepted_by_user_id`
- `sent_to_kitchen_by_user_id`
- `cancelled_by_user_id`
- `cancellation_reason`

These fields are added through the lightweight schema updater for existing installs.

## Added endpoints

- `POST /api/v1/orders/{order_id}/accept`
- `PUT /api/v1/orders/{order_id}/reception`
- `PUT /api/v1/orders/{order_id}/cancel`

## Reception workflow

1. New QR/staff order arrives.
2. Reception can accept it.
3. Reception can edit table number/customer note/staff note before kitchen handoff.
4. Reception sends it to kitchen.
5. Cancellation requires a reason.
6. Every action writes order history and audit logs.

## Frontend changes

The `/orders` operational screen now includes:

- Accept order button.
- Edit before kitchen button.
- Cancel with reason modal.
- Reception status column.
- Order audit trail modal.

This keeps the workflow usable for premium dine-in operations without turning the product into a delivery system.
