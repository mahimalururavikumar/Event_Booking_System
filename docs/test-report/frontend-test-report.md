# Frontend Test Report

Generated from `cd frontend && npm run lint && npm run build && npm test`

## Summary
- **Lint (`oxlint`):** 0 warnings, 0 errors (36 files)
- **Type-check & Build (`tsc -b && vite build`):** Passed
- **Test Files:** 5 passed, 5 total (`vitest run`)
- **Tests:** 17 passed, 17 total

## Suites
- `tests/authAndRouting.test.tsx` (7 tests): login/register validation, server error alerts, localStorage token/user persistence, `ProtectedRoute` (including admin redirect to `/admin`), `AdminRoute`, `api/client.ts` Bearer header & 401 auto-logout.
- `tests/eventsDashboard.test.tsx` (3 tests): upcoming event cards (`₹` INR formatting), disabled `Book` button + `Sold out`/`Started` badges, ticket stepper bounds (`1..seatsAvailable`), live total, seat refresh, debounced search query params & `Clear`.
- `tests/myBookings.test.tsx` (2 tests): `Cancel booking` visibility based on `canCancel`, confirmation modal, list refresh, and empty state.
- `tests/adminPage.test.tsx` (3 tests): `USER` blocked from `/admin`, create validation + `datetime-local` to ISO UTC + duplicate-code error display, prefilled edit, per-event `Add seats`, delete confirmation.
- `tests/uxAndAccessibility.test.tsx` (2 tests): `aria-busy` skeleton loaders, skip-to-content link, Retry error recovery, `Escape` key closing dialogs.
