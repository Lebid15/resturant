# Reception billing / table bills

Decision: the order reception/cashier screen is the operational center for orders, table service requests, and table billing. It must not show kitchen shortages or kitchen analytics.

Implemented:

- `GET /api/v1/orders/table-bills` returns open table bills grouped by table.
- `PUT /api/v1/orders/table-bills/{table_number}/payment` records table payment status and method.
- Payment statuses: `unpaid`, `partial`, `paid`.
- Payment methods: `cash`, `bank`, `electronic`, `mixed`.
- Reception page `/orders` now contains:
  - Smart orders table.
  - Smart table service requests table.
  - Smart invoices/table-bills table.

Notes:

- The billing section is visible only for reception/cashier roles.
- Kitchen shortages and kitchen summary remain outside reception.
- The current bill is grouped by table and based on open, non-cancelled orders that are not fully paid.
