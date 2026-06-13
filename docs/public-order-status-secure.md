# Public Order Status Security Update

## Change summary

The public menu no longer allows guests to check order status by table number. Table numbers are visible to everyone in the dining room, so using them for status lookup can expose other guests' orders.

## New public flow

1. Guest submits an order from the public QR menu.
2. The menu shows a clear order information card.
3. The card displays the order number prominently.
4. The guest is instructed to copy/save the order number to track the order later.
5. Available actions after order submission:
   - Track order status
   - Print/save invoice PDF
   - Send complaint and rating
   - Copy order number

## Status lookup

Status lookup is now only by order number:

```txt
GET /api/v1/public/restaurants/{slug}/orders/status?order_number=ORDER_NUMBER
```

The old table-number based lookup is not used by the frontend.

## Privacy rule

A guest can only see an order status if they have the order number. The system must not show all active orders for a table number.
