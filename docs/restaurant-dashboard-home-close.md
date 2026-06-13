# Restaurant Dashboard Home Close

This update closes the restaurant owner home dashboard as a professional operating screen.

## Scope

- Rebuilt `/restaurant/dashboard` with a cleaner premium layout.
- Removed non-essential homepage content and kept only operational information.
- Added professional SVG-based metric cards instead of emoji cards.
- Added clickable metric cards that route to the responsible pages.
- Added a strong restaurant status/header section with logo, slug, tables, currency, public menu link, copy link, and open/close order receiving action.
- Added active orders section with order number, status, date, time, table number, items count, and total.
- Added order pipeline summary for new, preparing, and ready orders.
- Added sales summary with delivered count, cancelled count, cancellation rate, and top item today.
- Added loading skeleton matching the same design system.
- Added Arabic/English centralized keys for all new homepage texts.

## Updated files

- `frontend/src/app/restaurant/dashboard/page.tsx`
- `frontend/src/i18n/dictionaries/ar.ts`
- `frontend/src/i18n/dictionaries/en.ts`

## Notes

- This phase is focused on the restaurant owner home page only.
- The page still uses the existing centralized formatting functions for Latin digits, money, date, and time.
- A full Next.js build was not executed in this environment because frontend dependencies are not installed inside the extracted workspace.
