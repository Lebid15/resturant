# Tables and Login Polish

## Changes

- Removed the print action from the unified QR card on the tables page.
- Added a dedicated save barcode action that downloads the shared menu QR as an SVG file.
- Kept one shared menu QR only; no separate QR per table.
- Kept table edit in a clear modal window with table number, seats, location, reservation status, and operational status.
- Redesigned the login page as a professional dashboard gateway:
  - Premium split layout.
  - Brand/operations panel.
  - Secure access messaging.
  - Language and theme controls.
  - Clean login form.
  - Quick demo account fill buttons.

## Files changed

- `frontend/src/app/restaurant/qr/page.tsx`
- `frontend/src/app/login/page.tsx`
- `frontend/src/i18n/dictionaries/ar.ts`
- `frontend/src/i18n/dictionaries/en.ts`
