# AGENTS.md — Event Ticket Booking System (TDD Kata)

You are pair-programming with me on a hiring assessment (Incubyte, "TDD Kata: Event Ticket Booking System").
The assessment is judged on HOW the code is built: clean code, SOLID, a clear folder structure, a Red-Green-Refactor
git history, and honest AI usage. I must be able to explain every line in an interview. You are my assistant, not the author:
I make the decisions, I write the core business logic and its tests, and I make the commits.

Repository: https://github.com/mahimalururavikumar/Event_Booking_System (branch `main`, remote `origin` already set,
first commit already exists with a README.md only).

---------------------------------------------------------------------
## 0. HOW YOU MUST WORK (read this before every task)
---------------------------------------------------------------------
1. Work on ONE task at a time from section 7 (T0, T1, T2 ...). Never start the next task until I type "continue".
2. At the start of a task, print: the task ID, the requirement IDs it covers (section 1), and a plan of at most 10 lines.
   Then go ahead. Only stop to ask me when something in the PDF is ambiguous AND not already settled in sections 4 and 7.
3. Follow TDD strictly (section 5): failing tests first (RED), then the minimum code to pass (GREEN), then clean up (REFACTOR).
   Never write implementation before a failing test exists.
4. YOU DO NOT COMMIT OR PUSH. After each RED, GREEN and REFACTOR step, print the exact `git add <files>` command and the
   full commit message (section 5) for ME to run. Run `git add`, `git commit` or `git push` yourself only if I explicitly say
   "you may commit this task". Never rewrite history (no amend after push, rebase, squash, force-push).
5. TASKS MARKED [CORE] ARE MINE TO WRITE. For these (T4 code-uniqueness rule, T9, T12) you must NOT write the tests or the
   service logic. Instead:
   a. Print a numbered list of test cases (name + one-line expected result + boundary values) and STOP.
   b. I write the tests and the logic myself. You may explain concepts or answer questions when I ask.
   c. When I say "review", you read my code and give feedback: bugs, missed rules from section 1, SOLID/clean-code issues.
      Suggest changes in words or tiny snippets; do not rewrite my files unless I ask.
   For all other tasks you may draft tests and code, but explain what you wrote and keep each piece small enough for me to follow.
6. Do NOT add endpoints, business rules, features or dependencies that are not in this file or the PDF.
   The only extra endpoint allowed is GET /api/health. Ask me before adding any dependency not named in section 2.
7. If the PDF is silent on something, do not decide silently. Add a stub to `docs/DECISIONS.md`: the question, the options and a
   recommended default. I will write the final "Decision" and "Reason" lines myself, in my own words.
8. Never touch the `prompts/` folder. Never delete or skip tests (`it.skip`, `xit`) to make a run pass. Never lower coverage
   thresholds. Never fake or summarise test output: paste the real result.
9. No copy-pasted code from other repositories or tutorials. Only official scaffolding commands (e.g. `npm create vite`,
   `npx prisma init`) are allowed. Write small readable pieces with meaningful comments (explain WHY, not WHAT) and clear names.
10. Never commit secrets or `.env`. Only `.env.example` with placeholder values.
11. END OF EVERY TASK: run the whole test suite and paste the real summary; list the requirement IDs now covered; ask me
    3 "explain-back" questions about what we just built (I must answer before "continue"); remind me to export this
    Antigravity session into `prompts/` exactly as exported; then STOP.

---------------------------------------------------------------------
## 1. REQUIREMENTS TRACEABILITY (source of truth = the PDF)
---------------------------------------------------------------------
Every task below says which IDs it covers. Nothing here may be missed.

### Backend
- R1  Backend in Node.js + TypeScript with Express.
- R2  Real database connected (PostgreSQL). An in-memory database is NOT acceptable for the application.
- R3  Users can register and log in; token-based auth (JWT) secures endpoints.
- R4  POST /api/auth/register
- R5  POST /api/auth/login
- R6  POST /api/events — add event (ADMIN only)
- R7  GET /api/events — list of all UPCOMING events
- R8  GET /api/events/search — search by name, venue, category, date range, price range
- R9  PUT /api/events/:id — update event details (ADMIN only)
- R10 DELETE /api/events/:id — delete event (ADMIN only)
- R11 POST /api/events/:id/book — body `{ "tickets": 2 }`; seats available decrease by that amount
- R12 POST /api/events/:id/add-seats — body `{ "seats": 50 }` (ADMIN only)
- R13 GET /api/bookings/me — the logged-in user's bookings
- R14 POST /api/bookings/:id/cancel — only the user who made the booking
- R15 Events and Bookings endpoints are PROTECTED (valid token required). Auth endpoints are public.
- R16 Every event has: unique ID, event code, name, venue, category (e.g. concert, conference, sports, theatre),
      date and time, ticket price, number of seats available.

### Business rules
- B1  Unique event code: no two events share a code. Adding OR updating with an existing code is rejected with a clear error.
- B2  Ticket count must be a whole number >= 1 and <= seats available. Invalid requests are rejected with a clear error
      and seats available must NOT change.
- B3  An event whose date and time have already passed cannot be booked.
- B4  Every successful booking stores: user, event, number of tickets, total price
      (ticket price AT THE TIME OF BOOKING x number of tickets), date and time of booking, status (confirmed | cancelled).
- B5  Cancellation: only the user who made the booking, only BEFORE the event starts. It marks the booking cancelled and
      returns its tickets to the seats available. A booking cannot be cancelled twice.

### Frontend
- F1  Single-page app using HTML5, CSS3, Tailwind and React.
- F2  User registration and login forms.
- F3  Dashboard/homepage showing all upcoming events.
- F4  Search and filter events.
- F5  "Book" button on each event; user chooses how many tickets; button DISABLED if the event is sold out or has already started.
- F6  "My Bookings" page listing the user's bookings, with a "Cancel" button only on bookings that can still be cancelled.
- F7  Admin UI: add, update, delete events, and add seats.
- F8  Visually appealing, responsive, great UX.

### Process and deliverables
- P1  Tests written BEFORE implementation; clear Red-Green-Refactor pattern in commit history (especially backend); high, meaningful coverage.
- P2  Clean, readable, maintainable code; SOLID; meaningful comments; clear naming.
- P3  Git with frequent, descriptive commits that narrate the development journey.
- P4  EVERY commit where AI was used carries the AI co-author trailer (section 5).
- P5  README.md containing: clear project explanation; local setup for BOTH backend and frontend; screenshots of the final app;
      a detailed section titled exactly "My AI Usage" (which tools, how used, reflection); a test report with suite results.
- P6  `prompts/` folder at repo root with the AI chat history of EVERY session, exactly as exported (no summarising/editing/converting).
- P7  Fresh repository (first commit dated after the assessment was received); no reuse of old assessments; no plagiarism.
- P8  Nice to have: live deployment and a CI/CD pipeline (they are called out as things that make a submission stand out).
- P9  Submission: public GitHub link (or a git bundle: `git bundle create <full-name>.bundle --all` then `git bundle verify`).

---------------------------------------------------------------------
## 2. FIXED STACK (do not change without asking me)
---------------------------------------------------------------------
Backend: Node.js 20+, TypeScript (strict), Express, Prisma ORM + PostgreSQL, Zod (request validation),
bcryptjs (password hashing), jsonwebtoken (JWT), helmet, cors, dotenv, Jest + ts-jest + Supertest, ESLint + Prettier.
Frontend: Vite + React + TypeScript, Tailwind CSS (current version, official Vite plugin), React Router,
Vitest + React Testing Library.
Tooling: docker-compose for local PostgreSQL, GitHub Actions for CI.

---------------------------------------------------------------------
## 3. FOLDER STRUCTURE (simple, organised by layer; create only what a task needs)
---------------------------------------------------------------------
Same top-level idea as my earlier projects: `frontend/` and `backend/`. Inside the backend, files are grouped by LAYER
(routes, controllers, services, repositories). Services hold the business rules; repositories hold the database queries.
```
Event_Booking_System/
├── .github/
│   └── workflows/ci.yml
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts                  # creates the admin user from env vars
│   ├── src/
│   │   ├── app.ts                   # createApp(deps): middleware + routes, no listen()
│   │   ├── server.ts                # loads env, builds dependencies, listens
│   │   ├── config/
│   │   │   └── env.ts               # validated environment variables
│   │   ├── routes/
│   │   │   ├── authRoutes.ts
│   │   │   ├── eventRoutes.ts
│   │   │   └── bookingRoutes.ts
│   │   ├── controllers/             # HTTP only: read request, call service, send response
│   │   │   ├── authController.ts
│   │   │   ├── eventController.ts
│   │   │   └── bookingController.ts
│   │   ├── services/                # ALL business rules live here
│   │   │   ├── authService.ts
│   │   │   ├── eventService.ts
│   │   │   └── bookingService.ts
│   │   ├── repositories/            # database access (interface + Prisma implementation per file)
│   │   │   ├── userRepository.ts
│   │   │   ├── eventRepository.ts
│   │   │   └── bookingRepository.ts
│   │   ├── validators/              # Zod schemas
│   │   │   ├── authSchemas.ts
│   │   │   ├── eventSchemas.ts
│   │   │   └── bookingSchemas.ts
│   │   ├── middleware/
│   │   │   ├── authenticate.ts      # verifies JWT -> req.user
│   │   │   ├── requireAdmin.ts
│   │   │   ├── validate.ts          # runs a Zod schema
│   │   │   └── errorHandler.ts      # errors -> { error: { code, message } }
│   │   └── utils/
│   │       ├── errors.ts            # AppError + ValidationError, NotFoundError, ConflictError, ...
│   │       ├── clock.ts             # Clock interface + SystemClock (injectable "now")
│   │       ├── jwt.ts
│   │       ├── password.ts
│   │       └── prisma.ts            # PrismaClient instance
│   ├── tests/
│   │   ├── helpers/                 # test DB reset, factories, FakeClock, fake repositories
│   │   ├── unit/                    # services with fake repositories + FakeClock
│   │   └── integration/             # Supertest against the real PostgreSQL test database
│   ├── .env.example
│   ├── eslint.config.mjs
│   ├── jest.config.ts
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── api/                     # client.ts (base URL, token header), authApi.ts, eventApi.ts, bookingApi.ts
│   │   ├── components/              # Navbar, EventCard, EventFilters, BookDialog, BookingCard, EventForm,
│   │   │                            # AddSeatsForm, ConfirmDialog, ProtectedRoute, AdminRoute, Spinner, Toast
│   │   ├── context/
│   │   │   └── AuthContext.tsx
│   │   ├── pages/                   # LoginPage, RegisterPage, EventsPage, MyBookingsPage, AdminPage
│   │   ├── utils/                   # formatDate, formatPrice, event status helpers
│   │   ├── types.ts                 # Event, Booking, User types
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── tests/                       # Vitest + React Testing Library
│   ├── index.html
│   ├── .env.example                 # VITE_API_URL
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── docs/
│   ├── DECISIONS.md                 # assumptions where the PDF is silent (my wording)
│   ├── API.md                       # endpoint reference
│   ├── screenshots/
│   └── test-report/
├── prompts/                         # AI chat history, exactly as exported (never edited)
├── AGENTS.md
├── docker-compose.yml
├── .gitignore
└── README.md
```

---------------------------------------------------------------------
## 4. ARCHITECTURE AND BEHAVIOUR RULES
---------------------------------------------------------------------
Layering (SOLID):
- route -> controller (HTTP only) -> service (ALL business rules) -> repository (DB access).
- Services depend on repository INTERFACES (dependency inversion). Real implementations are wired in `app.ts`/`server.ts` via `createApp(deps)`.
- "Now" always comes from an injected `Clock`. Never call `new Date()` inside business logic. This makes B3/B5 testable.
- One responsibility per file; small functions; no duplicated rule logic.
- Validate every request body/query/param with Zod at the boundary. Reject unknown keys on bodies (strict schemas).

Error format (all errors): `{ "error": { "code": "SOME_CODE", "message": "Human readable message", "details"?: ... } }`.
Status codes: 400 validation (incl. invalid ticket/seat counts), 401 missing/invalid/expired token or bad credentials,
403 authenticated but not allowed (not admin / not the booking owner), 404 not found, 409 conflict
(duplicate email, duplicate event code, already cancelled, event already started, event has bookings).

Auth:
- Register body `{ name, email, password }`; email stored lowercase and unique; password min 8 chars; hashed with bcrypt;
  `passwordHash` is NEVER returned. Role is ALWAYS `USER` on register (ignore/reject any `role` in the body).
- ADMIN accounts are created ONLY by `prisma/seed.ts` from env vars `ADMIN_EMAIL`, `ADMIN_PASSWORD` (idempotent).
- Login returns `{ token, user }`; wrong email and wrong password give the SAME 401 message.
- JWT payload: `sub` (user id), `role`; expiry from env (`JWT_EXPIRES_IN`, default 1h); secret from env (`JWT_SECRET`).

Data:
- Event fields (R16): `id` (uuid), `code`, `name`, `venue`, `category`, `dateTime` (stored UTC, ISO-8601 in the API),
  `price`, `seatsAvailable`. Event code is trimmed + uppercased before saving and has a DB UNIQUE constraint; also map a
  unique-violation (race condition) to the same 409 error.
- `category` is a lowercase string validated as non-empty; the UI offers concert, conference, sports, theatre as suggestions.
- DB CHECK constraint: `seatsAvailable >= 0` (add via raw SQL in the migration).
- Booking: `id`, `userId`, `eventId`, `tickets`, `pricePerTicket` (snapshot at booking time), `totalPrice`, `bookedAt`,
  `status` (`CONFIRMED` | `CANCELLED`), `cancelledAt` (nullable).
- Money: never use floating-point arithmetic for totals. Propose one safe representation (integer minor units, or Decimal)
  and put it in DECISIONS.md for me to confirm.
- "Upcoming" = `dateTime > now`. "Started/passed" = `dateTime <= now` (an event starting exactly now is NOT bookable).
- Updating an event (PUT) may change code, name, venue, category, dateTime, price. It may NOT change `seatsAvailable`
  (seats change only via booking, cancellation and add-seats). Existing bookings keep their price snapshot.

Concurrency (B2, B5): booking and cancelling run inside a DB transaction using a conditional update
(e.g. `UPDATE ... SET seats = seats - n WHERE id = ? AND seats >= n`, check affected rows) so seats can never go
negative or be oversold. Cancelling uses a conditional status change (`WHERE status = 'CONFIRMED'`) so seats are returned once.

Security basics: helmet, CORS limited by env `CORS_ORIGIN`, no secrets in git, error messages that don't leak internals.

---------------------------------------------------------------------
## 5. TDD AND COMMIT PROTOCOL (every task)
---------------------------------------------------------------------
For each behaviour inside a task:
A. RED — tests first. Run them and SHOW that they fail for the RIGHT reason (not a typo/import error).
   Proposed commit: `test(<scope>): <what behaviour is specified>`.
B. GREEN — minimum code to pass. Run tests, show they pass.
   Proposed commit: `feat(<scope>): <what now works>` (or `fix`, `chore`, `ci`).
C. REFACTOR — improve names/structure/duplication while tests stay green. Proposed commit: `refactor(<scope>): <what improved>`.
   If nothing needs refactoring, skip it (no empty commits).
Do several small RED/GREEN cycles per task rather than one big commit. Conventional prefixes:
`feat`, `fix`, `test`, `refactor`, `chore`, `docs`, `ci`, `style`.

You print the commit; I run it. Print it like this (message to be saved to a temp file outside the repo and used with `git commit -F`):
```
feat(auth): implement user registration endpoint

Used an AI assistant to generate the initial controller and service,
then reviewed the validation rules and duplicate-email handling.


Co-authored-by: Google Antigravity <AI@users.noreply.github.com>
```
Trailer rule: include the `Co-authored-by` trailer ONLY in commits where AI wrote or materially changed the code/tests/docs
in that commit. If I tell you I wrote a commit myself, propose the message WITHOUT the trailer. The body must say honestly what
the AI did and what I did. (Git collapses two blank lines into one; it is still a valid trailer.)
Never stage `.env`, `node_modules`, build output or coverage folders.

---------------------------------------------------------------------
## 6. TEST STRATEGY
---------------------------------------------------------------------
- Unit tests (`tests/unit`): services with fake in-memory repositories and a `FakeClock`. They test every business rule fast.
  (Fakes are for TESTS only; the application uses PostgreSQL — R2.)
- Integration tests (`tests/integration`): Supertest against the real app with the real PostgreSQL TEST database
  (`DATABASE_URL_TEST`), database reset between tests. They prove endpoints, auth, status codes and DB behaviour.
- Test names describe behaviour: `rejects booking when tickets exceed seats available and leaves seats unchanged`.
- Test each rule at its boundary (0, 1, seats, seats+1; event time = now - 1s, now, now + 1s).
- Jest coverage thresholds: >= 90% statements/lines for `src/services/**`, >= 85% global. Save the final report in `docs/test-report/`.
- Frontend: Vitest + React Testing Library for forms, disabled states, filters, protected routes.

---------------------------------------------------------------------
## 7. TASKS (strictly in this order, one at a time)
---------------------------------------------------------------------

### T0 — Repository and backend scaffold          (covers R1, P2, P3)
Do: `.gitignore`, `docker-compose.yml` (PostgreSQL with a dev database and a test database), `backend/` (npm init, strict tsconfig,
ESLint + Prettier, Jest + ts-jest + Supertest config, scripts: `dev`, `build`, `start`, `lint`, `test`, `test:cov`), only the
folders needed now, `.env.example`, `docs/DECISIONS.md` (empty template).
Note: this `AGENTS.md` was drafted with Claude. Its commit message should carry `Co-authored-by: Claude <AI@users.noreply.github.com>`.
Done when: `npm run build` and `npm run lint` pass, `npm test` runs (`--passWithNoTests` allowed only in this task).

### T1 — App skeleton, database, error handling, CI   (covers R2, P8)
RED: `GET /api/health` returns 200 `{ "status": "ok" }`; the app can reach the database; unknown route -> 404 in the standard error format; a thrown AppError is mapped correctly.
GREEN: `createApp`, `server.ts`, env validation, Prisma schema (User, Event, Booking as in section 4), first migration with the CHECK constraint, test DB helper, `errorHandler`, `AppError` classes, `Clock`.
Also: `.github/workflows/ci.yml` — on push/PR: PostgreSQL service container, install, lint, build, `prisma migrate deploy`, `npm run test:cov`; upload coverage as an artifact.

### T2 — Auth: register               (covers R3, R4)
Tests first: 201 with user `{ id, name, email, role }` and NO password/hash; password stored hashed; duplicate email -> 409 (case-insensitive);
invalid name/email/password (<8) -> 400 with clear messages; a `role` sent in the body is ignored/rejected and the user is `USER`.

### T3 — Auth: login, JWT, route guards, admin seed   (covers R3, R5, R15)
Tests first: valid login -> 200 `{ token, user }`; wrong password and unknown email -> same 401 message; token contains `sub` and `role` and expires;
`authenticate` rejects missing/malformed/expired/tampered tokens with 401; `requireAdmin` returns 403 for USER and passes ADMIN
(use a test-only route registered inside the test, not in the real app).
Then `prisma/seed.ts` + `npm run seed` (idempotent; reads `ADMIN_EMAIL`/`ADMIN_PASSWORD`); test that running it twice creates one admin.
Add a DECISIONS.md stub for "how do admins get created".

### T4 — Events: create (admin)        (covers R6, R15, R16, B1)   [CORE for the B1 rule]
Agent may draft: ADMIN -> 201 with all R16 fields and a unique id; USER -> 403; no token -> 401; each field missing/invalid -> 400
(price numeric >= 0, dateTime valid ISO-8601, seatsAvailable integer >= 0, non-empty code/name/venue/category).
[CORE — I write]: the unique event code rule (B1): duplicate code -> 409 `EVENT_CODE_EXISTS`, also when it differs only by case/whitespace, and the DB unique-violation mapped to the same 409. Agent lists the test cases first (rule 5 of section 0) and stops for that part.

### T5 — Events: list upcoming         (covers R7, R15)
Tests first (FakeClock): returns only events with `dateTime > now`, sorted by date ascending; includes sold-out events (seatsAvailable 0);
excludes events that already started; empty result is `[]`; 401 without token.

### T6 — Events: search                (covers R8, R15)
Route must be registered BEFORE `/:id` routes so `search` is not treated as an id.
Query params (all optional, combined with AND): `name` (partial, case-insensitive), `venue` (partial, case-insensitive),
`category` (case-insensitive exact), `from` and `to` (date range on `dateTime`, inclusive), `minPrice`, `maxPrice` (inclusive). Only upcoming events are returned.
Tests first: each filter alone; combinations; no match -> `[]`; invalid params -> 400 (non-numeric price, bad date, `from` > `to`, `minPrice` > `maxPrice`); 401 without token.

### T7 — Events: update (admin)        (covers R9, B1, R15)
Tests first: ADMIN updates fields -> 200; partial update allowed (at least one field); USER -> 403; unknown id -> 404;
changing the code to one used by ANOTHER event -> 409; re-sending the event's OWN code is fine; `seatsAvailable` in the body -> 400; invalid values -> 400.
(Reuse the code-uniqueness logic I wrote in T4; do not duplicate it.)

### T8 — Events: delete (admin)        (covers R10)
Tests first: ADMIN -> 204 and the event is gone; USER -> 403; unknown id -> 404; no token -> 401.
Rule added together with T9: deleting an event that has bookings -> 409 `EVENT_HAS_BOOKINGS` (DECISIONS.md stub).

### T9 — Bookings: book tickets        (covers R11, B2, B3, B4, R15)   [CORE — I write tests and logic]
Agent prints the test-case list below, expanded with boundary values, and STOPS. I write the tests and the service. Agent reviews on "review".
Cases to cover:
- success: 201, seats decrease by `tickets`; booking stores user, event, tickets, `pricePerTicket` snapshot, `totalPrice = price x tickets`, `bookedAt` (from the Clock), status CONFIRMED;
- `tickets` must be a JSON integer >= 1: reject missing, null, `"2"` (string), 0, -1, 1.5, NaN -> 400 `INVALID_TICKET_COUNT`, seats unchanged;
- `tickets` > seatsAvailable -> 400 `NOT_ENOUGH_SEATS`, seats unchanged; `tickets` == seatsAvailable succeeds and leaves 0; booking a sold-out event is rejected;
- event not found -> 404; event with `dateTime <= now` (test now-1s and exactly now) -> 409 `EVENT_ALREADY_STARTED`, seats unchanged;
- changing the event price after booking does not change the existing booking total (also covers the T7 note);
- no token -> 401; deleting an event with bookings -> 409 (T8 rule).
Seat decrement must be a conditional update inside a transaction (section 4).

### T10 — Events: add seats (admin)    (covers R12, R15)
Tests first: ADMIN `{ "seats": 50 }` increases seatsAvailable by 50; USER -> 403; no token -> 401; invalid `seats` (missing, 0, negative, 1.5, string) -> 400;
unknown event -> 404; a sold-out event becomes bookable again after adding seats.

### T11 — Bookings: my bookings         (covers R13, R15)
Tests first: returns ONLY the caller's bookings; each item includes booking fields plus event summary (id, code, name, venue, dateTime);
a derived `canCancel` boolean = status CONFIRMED and event not started (computed in ONE place in the service using the Clock);
newest first; empty -> `[]`; no token -> 401.

### T12 — Bookings: cancel             (covers R14, B5, R15)   [CORE — I write tests and logic]
Agent prints the test-case list below, expanded with boundary values, and STOPS. I write the tests and the service. Agent reviews on "review".
Check order: exists -> owner -> not already cancelled -> event not started. Cases:
- owner cancels: status CANCELLED, `cancelledAt` set, the event's seats increase by the booking's tickets;
- another USER -> 403 and nothing changes; an ADMIN who is not the owner -> 403 (only the user who made it can cancel);
- unknown id -> 404; already cancelled -> 409 `ALREADY_CANCELLED` and seats are NOT returned twice;
- event already started (`dateTime <= now`) -> 409 `EVENT_ALREADY_STARTED`, seats unchanged; no token -> 401;
- cancel then book again works and seat counts stay correct.

### T13 — Concurrency, hardening, backend refactor   (covers B2, B5, P1, P2)
Tests first: N parallel booking requests for the last seats never oversell (seats never < 0, sum of confirmed tickets <= capacity);
two parallel cancels of one booking return seats once; the DB CHECK constraint blocks negative seats.
Then a SOLID/clean-code review pass of the whole backend (duplicated rules, small functions, JSDoc on public service methods,
consistent error codes), `helmet` + `cors`, confirm no response leaks `passwordHash`. Write `docs/API.md`.
Run `npm run test:cov`; save the report under `docs/test-report/`. Coverage thresholds must pass.

### T14 — Frontend scaffold and auth    (covers F1, F2)
Vite + React + TS, Tailwind, React Router, `api/client.ts` (base URL from `VITE_API_URL`, `Authorization: Bearer`, on 401 logs out),
`AuthContext` (token + user in localStorage), Navbar (Admin link only for ADMIN), `ProtectedRoute`, `AdminRoute`,
Login and Register pages with client-side validation and server error display.
Tests first: forms render, validation messages, successful login stores the token and redirects, protected route redirects to login, admin route blocks USER.

### T15 — Frontend: events dashboard, search/filter, booking   (covers F3, F4, F5)
Event cards show name, code, venue, category, date/time, price, seats left, and badges "Sold out" / "Started".
Filters for name, venue, category (dropdown), date range, price range (debounced, with "Clear"), calling `/api/events/search`
(or `/api/events` when no filter is set). Book dialog with a ticket stepper limited to 1..seatsAvailable, live total price, confirm.
The Book button is DISABLED when `seatsAvailable === 0` or `dateTime <= now` (evaluated against the current time on render). Loading, empty and error states; toasts; seats refresh after booking.
Tests first: disabled when sold out; disabled when started; stepper limits; filter values become query params; server error is shown.

### T16 — Frontend: My Bookings            (covers F6)
List each booking with event, tickets, total price, booked-at, status badge. "Cancel" button ONLY when the API says `canCancel` is true;
confirmation dialog; list refreshes after cancel. Tests first: cancel button hidden for cancelled/started bookings, shown otherwise; cancel flow updates the list; empty state.

### T17 — Frontend: admin UI                 (covers F7)
Admin page: create event form, edit event form (prefilled), delete with confirmation, add-seats form per event. `datetime-local` converted to ISO UTC.
Show server errors (e.g. duplicate event code). Tests first: forms validate, duplicate-code error is displayed, delete asks for confirmation, USER cannot open the page.

### T18 — UX polish and responsiveness      (covers F8)
Consistent visual design, mobile-first layouts verified from 320px to desktop, accessible labels/focus/aria, skeleton loaders, keyboard-friendly dialogs.
No new features. Keep all tests green.

### T19 — Documentation                      (covers P5)
Write README.md with: project explanation; live link (if deployed); features; tech stack; architecture and folder structure;
API summary (link to docs/API.md); "Assumptions" (from docs/DECISIONS.md, in my wording); local setup for BOTH backend and frontend
(prerequisites, `.env` files, docker-compose, migrate, seed admin, run backend, run frontend, run tests);
a "Screenshots" section (list which screenshots I must capture into `docs/screenshots/` and wire the image links);
a "Test report" section (backend coverage table, frontend results, how to re-run); CI badge.
"My AI Usage": create ONLY a factual skeleton (tools used, what AI generated per area, based on `git log --grep "Co-authored-by"`
and what I wrote myself). Leave the reflection paragraphs for ME to write in my own words. Do not write them.

### T20 — Deployment (optional, brownie points)   (covers P8)
Guide me through deploying: PostgreSQL (e.g. Neon), backend (e.g. Render/Railway), frontend (e.g. Vercel/Netlify). Env vars, CORS origin,
migrations on deploy, seeding the admin, automatic deploy from `main`. Add the live link to the README.

### T21 — Final audit                         (covers everything)
Produce a table: every ID from section 1 -> where it is implemented (file) and tested (test name). Flag anything missing.
Check: first commit date is after the assessment date; `git log` shows RED/GREEN/REFACTOR sequences; list every commit WITHOUT a co-author
trailer so I can confirm I wrote those myself; `.env` is not tracked; `prompts/` exists and is untouched; README has all required sections;
CI is green; a clean clone -> install -> test works. Print the submission steps (public GitHub link, or the `git bundle create` / `git bundle verify` commands).
Do not claim success for anything you did not verify by running it.

---------------------------------------------------------------------
## 8. START
---------------------------------------------------------------------
Begin with T0 only. Print the plan, do the work, show the results and the commit messages for me to run, then stop and wait for me to type "continue".
