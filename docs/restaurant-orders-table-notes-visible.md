# Restaurant Orders Table - All Items and Notes Visible

This update closes a UX issue in the restaurant orders page.

## Changes

- The orders table now displays all order items directly in the row.
- Removed the collapsed `+ more items` behavior from the main orders table.
- Added a dedicated visible `Customer note` column.
- Customer notes are displayed in a highlighted warning card instead of a small hidden indicator.
- Item options are shown under each item without truncation.
- Item notes are shown directly under the related item.
- Increased the table minimum width to keep the layout readable.

## Affected file

- `frontend/src/app/restaurant/orders/page.tsx`
