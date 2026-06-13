# Phase D — Platform Control Center

This phase upgrades the platform admin area from basic CRUD screens to an operating control center for restaurants and subscriptions.

## Backend additions

- Enhanced `GET /api/v1/admin/restaurants/dashboard` with:
  - platform metrics
  - restaurants needing attention
  - subscription alerts
  - latest internal platform notes
  - subscription status distribution
- Added internal restaurant notes:
  - `GET /api/v1/admin/restaurants/{restaurant_id}/notes`
  - `POST /api/v1/admin/restaurants/{restaurant_id}/notes`
  - `PUT /api/v1/admin/restaurants/{restaurant_id}/notes/{note_id}`
- Added quick subscription extension:
  - `POST /api/v1/admin/subscriptions/{subscription_id}/extend`

## Frontend additions

- Rebuilt platform dashboard as a monitoring screen.
- Rebuilt restaurants page with operational metrics and internal notes.
- Added quick restaurant activation/suspension buttons.
- Added quick subscription extension buttons for 30 days or one year.

## Purpose

The platform owner can now track restaurant health, expiring subscriptions, customer follow-up notes, and daily activity without opening every restaurant separately.
