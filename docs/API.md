# Event Ticket Booking System — API Reference

Base URL: `http://localhost:4000/api`

## Authentication
All `/api/events*` and `/api/bookings*` endpoints require a valid JWT bearer token:
```http
Authorization: Bearer <token>
```
`/api/health` and `/api/auth/*` endpoints are public.

## Standard Error Format
Every error response uses:
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable message",
    "details": []
  }
}
```
(`details` is included on validation failures when present.)

Common status & error codes:
- `400`: `VALIDATION_ERROR`, `INVALID_JSON`, `INVALID_TICKET_COUNT`, `NOT_ENOUGH_SEATS`
- `401`: `UNAUTHORIZED`, `INVALID_CREDENTIALS`
- `403`: `FORBIDDEN`
- `404`: `NOT_FOUND`, `EVENT_NOT_FOUND`, `BOOKING_NOT_FOUND`
- `409`: `EMAIL_EXISTS`, `EVENT_CODE_EXISTS`, `EVENT_HAS_BOOKINGS`, `EVENT_ALREADY_STARTED`, `ALREADY_CANCELLED`

---

## Health

### `GET /api/health`
Public health check verifying database connectivity.
- **200 OK**: `{ "status": "ok" }`

---

## Auth

### `POST /api/auth/register`
Registers a new `USER` account (email stored lowercase; `role` is rejected/ignored and always `USER`).
- **Body**:
  ```json
  { "name": "Alice", "email": "alice@example.com", "password": "Password123" }
  ```
  - `name`: non-empty string (max 100)
  - `email`: valid email
  - `password`: 8–128 characters
- **201 Created**:
  ```json
  {
    "user": {
      "id": "uuid",
      "name": "Alice",
      "email": "alice@example.com",
      "role": "USER"
    }
  }
  ```
- **409 Conflict**: `EMAIL_EXISTS`

### `POST /api/auth/login`
Authenticates an existing user or seeded admin and returns a JWT (`sub`, `role`, `exp`).
- **Body**:
  ```json
  { "email": "alice@example.com", "password": "Password123" }
  ```
- **200 OK**:
  ```json
  {
    "token": "<jwt>",
    "user": { "id": "uuid", "name": "Alice", "email": "alice@example.com", "role": "USER" }
  }
  ```
- **401 Unauthorized**: `INVALID_CREDENTIALS` (identical message for unknown email and wrong password)

---

## Events (Authenticated; mutations require `ADMIN`)

### `GET /api/events`
Lists all upcoming events (`dateTime > now`), sorted by `dateTime` ascending, including sold-out events (`seatsAvailable = 0`).
- **200 OK**: `{ "events": [EventDTO, ...] }`

### `GET /api/events/search`
Searches upcoming events (`dateTime > now`) combining all supplied query filters with `AND`, sorted by `dateTime` ascending.
- **Query params (all optional)**:
  - `name` (partial, case-insensitive)
  - `venue` (partial, case-insensitive)
  - `category` (exact, case-insensitive)
  - `from`, `to` (inclusive date `YYYY-MM-DD` or ISO-8601 date-time; rejects `from > to`)
  - `minPrice`, `maxPrice` (inclusive non-negative number; rejects `minPrice > maxPrice`)
- **200 OK**: `{ "events": [EventDTO, ...] }`
- **400 Bad Request**: `VALIDATION_ERROR`

### `POST /api/events` *(ADMIN only)*
Creates a new event. `code` is trimmed + uppercased; `category` is trimmed + lowercased.
- **Body**:
  ```json
  {
    "code": "CONF-2026",
    "name": "Tech Summit",
    "venue": "Main Hall",
    "category": "conference",
    "dateTime": "2026-12-25T18:00:00.000Z",
    "price": 99.5,
    "seatsAvailable": 120
  }
  ```
- **201 Created**: `{ "event": EventDTO }`
- **409 Conflict**: `EVENT_CODE_EXISTS`

### `PUT /api/events/:id` *(ADMIN only)*
Partially or fully updates editable fields (`code`, `name`, `venue`, `category`, `dateTime`, `price`). `seatsAvailable` is rejected (`400`). Existing bookings retain their `pricePerTicket` snapshot.
- **200 OK**: `{ "event": EventDTO }`
- **404 Not Found**: `EVENT_NOT_FOUND`
- **409 Conflict**: `EVENT_CODE_EXISTS`

### `DELETE /api/events/:id` *(ADMIN only)*
Deletes an event if it has no bookings.
- **204 No Content**
- **404 Not Found**: `EVENT_NOT_FOUND`
- **409 Conflict**: `EVENT_HAS_BOOKINGS`

### `POST /api/events/:id/add-seats` *(ADMIN only)*
Atomically increments `seatsAvailable`.
- **Body**: `{ "seats": 50 }` (`integer >= 1`)
- **200 OK**: `{ "event": EventDTO }`
- **404 Not Found**: `EVENT_NOT_FOUND`

---

## Bookings (Authenticated)

### `POST /api/events/:id/book`
Atomically decrements `seatsAvailable` inside a transaction and creates a `CONFIRMED` booking with a price snapshot (`totalPrice = pricePerTicket * tickets`) and `bookedAt` timestamp.
- **Body**: `{ "tickets": 2 }` (`integer >= 1`)
- **201 Created**: `{ "booking": BookingDTO }`
- **400 Bad Request**: `INVALID_TICKET_COUNT` | `NOT_ENOUGH_SEATS`
- **404 Not Found**: `EVENT_NOT_FOUND`
- **409 Conflict**: `EVENT_ALREADY_STARTED`

### `GET /api/bookings/me`
Lists the caller's bookings newest-first, each including `event` summary (`id`, `code`, `name`, `venue`, `dateTime`) and derived `canCancel` (`status === 'CONFIRMED' && event.dateTime > now`).
- **200 OK**: `{ "bookings": [MyBookingDTO, ...] }`

### `POST /api/bookings/:id/cancel`
Cancels a booking owned by the caller before the event starts (`dateTime > now`), sets `cancelledAt`, and returns its tickets to `seatsAvailable`.
- **200 OK**: `{ "booking": BookingDTO }`
- **403 Forbidden**: `FORBIDDEN` (if caller is not the booking owner)
- **404 Not Found**: `BOOKING_NOT_FOUND`
- **409 Conflict**: `ALREADY_CANCELLED` | `EVENT_ALREADY_STARTED`
