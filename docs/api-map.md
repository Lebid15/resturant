# API Map

## Auth
- POST /api/v1/auth/login
- GET /api/v1/auth/me
- POST /api/v1/auth/logout

## Platform Admin
- GET/POST /api/v1/admin/restaurants
- GET/PUT /api/v1/admin/restaurants/{id}
- PUT /api/v1/admin/restaurants/{id}/activate
- PUT /api/v1/admin/restaurants/{id}/suspend
- GET/POST /api/v1/admin/plans
- GET/POST /api/v1/admin/subscriptions

## Restaurant Dashboard
- GET/PUT /api/v1/restaurant/profile
- CRUD /api/v1/restaurant/categories
- CRUD /api/v1/restaurant/products
- CRUD /api/v1/restaurant/options/groups
- CRUD /api/v1/restaurant/employees
- GET /api/v1/restaurant/reports/today

## Orders
- GET /api/v1/orders
- GET /api/v1/orders/{id}
- PUT /api/v1/orders/{id}/status

## Public
- GET /api/v1/public/restaurants/{slug}/menu
- POST /api/v1/public/orders
- GET /api/v1/public/orders/{order_number}

## Realtime
- WS /api/v1/ws/restaurants/{restaurant_id}/orders
