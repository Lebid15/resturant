# Phase G — Owner Performance Reports & Advanced Settings

This phase turns the owner dashboard from sales-only reporting into operational reporting.

## Backend

New endpoint:

- `GET /api/v1/restaurant/reports/performance`

Returns:

- reception average acceptance time
- kitchen average preparation time
- waiter average delivery handoff time
- delayed orders versus expected preparation time
- kitchen performance summary
- waiter performance summary
- staff activity by role and user
- cancellation reasons

New restaurant settings fields:

- `receipt_header`
- `receipt_footer`
- `receipt_show_logo`
- `qr_public_base_url`
- `qr_print_note`
- `qr_show_table_name`

The lightweight schema updater adds these fields automatically for existing databases.

## Frontend

New page:

- `/restaurant/performance`

New settings section:

- Restaurant Settings → Invoice & QR settings

Updated invoice rendering:

- receipt header/footer are now configurable
- restaurant logo can be shown/hidden on the receipt

Updated QR page:

- QR links can use a configured public base URL
- QR print note appears under the QR code
- table name/label display can be controlled from settings
