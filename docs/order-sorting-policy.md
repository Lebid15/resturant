# Order sorting policy

Orders shown to operational staff must help staff serve customers in the correct sequence.

## Default ordering

1. Unfinished orders appear before completed/cancelled orders.
2. Status priority is:
   - جديد
   - قيد التجهيز
   - جاهز
   - تم التسليم
   - ملغية
3. Inside every status, orders are sorted from oldest to newest by creation time.

This prevents a new request from being handled before an older request in the same stage.

## Applies to

- `/orders` operational screen
- `/restaurant/orders` restaurant orders table
- Dashboard current orders table
- Backend `/api/v1/restaurant/orders` default list response
