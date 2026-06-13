# Dashboard Close Phase 7

This phase closes the remaining restaurant dashboard pages that still had scattered UI text and non-central feedback handling.

## Scope

- Restaurant home dashboard
- Employees
- Offers and discounts
- Complaints
- QR and tables

## Completed

- Moved page text to `ar.ts` and `en.ts` for:
  - `dashboardPage`
  - `employeesPage`
  - expanded `offersPage`
  - expanded `complaintsPage`
  - expanded `tablesPage`
- Updated the restaurant dashboard to read live counts for:
  - active offers
  - new complaints
- Replaced local success/error message blocks with centralized toast feedback in:
  - employees
  - offers
  - complaints
  - QR/tables
- Added centralized confirmation dialogs for dangerous actions:
  - deleting offers
  - deactivating tables
  - regenerating table QR codes
- Removed remaining direct Arabic UI text from the closed pages and made them dictionary-driven.
- Kept all number/date formatting routed through central format helpers.

## Notes

This phase does not add new database tables. It is a frontend closure and centralization phase for the restaurant owner dashboard.
