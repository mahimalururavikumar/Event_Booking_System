# Architectural Decisions

This file records assumptions and design decisions where the specification is silent.
Each entry follows the format: Question, Options, Recommended Default, Decision, Reason.

## 1. Monetary Representation
- **Question:** How should monetary amounts (`Event.price`, `Booking.pricePerTicket`, `Booking.totalPrice`) be stored and calculated without floating-point arithmetic errors?
- **Options:**
  1. Store fixed-precision decimals (`DECIMAL(10, 2)`) in PostgreSQL and use `Prisma.Decimal` arithmetic (`price.mul(tickets)`).
  2. Store integer minor units (e.g., cents/paise as `Int`) in PostgreSQL and convert at the API/UI boundary.
- **Recommended Default:** Option 1 (`DECIMAL(10, 2)` with `Prisma.Decimal`), because it performs exact decimal arithmetic without IEEE-754 floating-point drift and works naturally with numeric API prices without hardcoding a currency's minor-unit factor.
- **Decision:** *(to be filled in by you)*
- **Reason:** *(to be filled in by you)*

## 2. Register Response Payload Shape
- **Question:** What JSON shape should `POST /api/auth/register` return on `201 Created`?
- **Options:**
  1. `{ "user": { id, name, email, role } }` (wrapped in a `user` key, matching `{ token, user }` returned by login).
  2. `{ id, name, email, role }` (flat user object at the top level).
- **Recommended Default:** Option 1 (`{ "user": { id, name, email, role } }`), because it keeps the `user` object shape identical across register and login endpoints.
- **Decision:** *(to be filled in by you)*
- **Reason:** *(to be filled in by you)*

## 3. Admin Account Creation
- **Question:** How should `ADMIN` accounts be created?
- **Options:**
  1. Idempotent seed script (`prisma/seed.ts`, run via `npm run seed`) reading `ADMIN_EMAIL` and `ADMIN_PASSWORD` from environment variables; public registration always creates `USER`.
  2. Public registration endpoint accepting an admin invite token or role flag.
- **Recommended Default:** Option 1 (idempotent seed script only), because keeping public registration strictly `USER`-only eliminates privilege-escalation risk on public endpoints.
- **Decision:** *(to be filled in by you)*
- **Reason:** *(to be filled in by you)*

## 4. Deleting an Event That Has Bookings
- **Question:** What should `DELETE /api/events/:id` do if bookings already exist for that event?
- **Options:**
  1. Reject deletion with `409 Conflict` (`EVENT_HAS_BOOKINGS`) so historical booking/price records are preserved.
  2. Cascade-delete or soft-delete the event and all associated bookings.
- **Recommended Default:** Option 1 (`409 EVENT_HAS_BOOKINGS`), because deleting an event with bookings destroys users' booking history and audit trails.
- **Decision:** *(to be filled in by you)*
- **Reason:** *(to be filled in by you)*

