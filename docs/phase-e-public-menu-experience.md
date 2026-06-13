# Phase E — Public Menu Experience Close

This phase upgrades the public QR menu from a simple list into a premium in-house ordering experience.

## Added

- Public menu operating modes:
  - `menu_only`: menu display only, no QR ordering.
  - `reception_approval`: QR orders go to reception first.
  - `direct_to_kitchen`: QR orders are automatically marked as sent to the kitchen.
- Restaurant settings selector for the public menu operating mode.
- Public API now exposes `public_order_mode` in restaurant menu payload.
- Public order endpoint respects the selected operating mode.
- Public menu search across item names, descriptions, tags, allergens, and category names.
- Quick menu filters: all, featured, discounted, fast preparation.
- Product meta badges for preparation time, calories, allergens, and tags.
- Menu-only mode disables add-to-order buttons and shows a clear customer-facing explanation.

## Notes

- `reception_approval` remains the safest default for premium full-service restaurants.
- `direct_to_kitchen` should be used only by restaurants that are operationally ready for direct QR-to-kitchen workflow.
- `menu_only` is useful for luxury venues that want QR browsing without replacing waiter service.
