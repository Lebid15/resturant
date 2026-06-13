# Phase F — Owner Dashboard & Inventory Close

This phase turns the restaurant owner area into an operational control center rather than a simple QR-menu dashboard.

## Backend

Added endpoint:

```text
GET /api/v1/restaurant/owner-dashboard
```

It returns a consolidated owner summary:

- Today's operations: orders, revenue, active orders, delayed orders, cancellation rate, average order value.
- Menu quality: readiness score, missing images, missing descriptions, missing English names, missing preparation time, unavailable items, empty categories.
- Service quality: open service requests, open complaints, average rating.
- Inventory/Kitchen shortages: open shortages, critical shortages, latest shortage records.
- Resources: active tables, total tables, active staff.
- Subscription: current status, days remaining, active/expired state, plan name.
- Smart recommendations with action links.

## Frontend

Updated:

```text
/restaurant/dashboard
```

Added an owner control center block with:

- Menu readiness score.
- Service request and complaint counters.
- Kitchen shortage counters.
- Subscription health.
- Delayed order indicator.
- Menu quality warnings.
- Smart recommendations.
- Latest kitchen shortages.

Added new page:

```text
/restaurant/inventory
```

This is a lightweight inventory/shortage register for the owner/manager:

- Add a shortage reported by the kitchen.
- Filter active/all/open/in-progress/resolved/ignored shortages.
- Search by material, category, unit, note, status, or severity.
- Mark shortages as in progress, resolved, or ignored.
- Track critical and high-priority shortages.

Added sidebar entry:

```text
المخزون والنواقص / Inventory & Shortages
```

## Scope decision

This is not yet a full accounting-grade inventory module. It is the professional first step:

- Kitchen reports shortages.
- Owner/manager follows and resolves them.
- Dashboard includes shortages in operational health.
- Later phases can link raw materials to menu items and deduct estimated stock by sales.
