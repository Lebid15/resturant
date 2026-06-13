# Public Menu Status & Complaints

Added to the public QR menu:

- A clear **حالة طلبي** button.
- A clear **شكوى** button.
- Customers can enter their table number and see active orders for that table.
- The order status view shows status, date, time, table number, total, all items, options, item notes, and customer note.
- Remaining preparation time is calculated from `sent_to_kitchen_at` and `estimated_preparation_minutes` when available.
- The customer can print/save the invoice PDF from the order status screen.
- Customers can submit a complaint/note linked to table number and optionally order number.

Backend endpoint added:

```txt
GET /api/v1/public/restaurants/{slug}/orders/status?table_number=5
```

Frontend service functions added:

```txt
getPublicOrdersByTable(slug, tableNumber)
createPublicFeedback(payload)
```
