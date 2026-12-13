# EventHub: Event Ticket Booking System

[![CI](https://github.com/mahimalururavikumar/Event_Booking_System/actions/workflows/ci.yml/badge.svg)](https://github.com/mahimalururavikumar/Event_Booking_System/actions/workflows/ci.yml)

A full-stack event ticket booking app. Users register, browse and search upcoming events, book tickets and cancel bookings. Admins create, edit and delete events and add seats. It was built test-first, with a layered backend and a transactional booking flow that cannot oversell seats.

## Live demo
- **App:** https://event-booking-system-asr8.vercel.app
- **API health check:** https://event-booking-ap.onrender.com/api/health

> The backend runs on a free Render plan and sleeps when idle. The first request can take up to a minute.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@example.com` | `Incubyte@143` |
| User | `demo.user@example.com` | `demo@123` |

You can also register your own user from the Register page.

## Screenshots

### Sign in
![Sign in](docs/screenshots/01-login.png)

### Events dashboard
![Events dashboard](docs/screenshots/02-events-dashboard.png)

### Book tickets
![Booking dialog](docs/screenshots/03-book-dialog.png)

### My Bookings
![My Bookings](docs/screenshots/04-my-bookings.png)

### Admin: create event
![Admin create event](docs/screenshots/05-admin-create.png)

### Admin: manage events
![Admin manage events](docs/screenshots/06-admin-manage.png)

## Features

### Users
- Register and log in (JWT authentication).
- See upcoming events, and search and filter by name, venue, category, date range and price range.
- Book tickets with a ticket stepper and a live total price. The **Book** button is disabled when an event is sold out or has started.
- **My Bookings** page with a **Cancel booking** button only on bookings that can still be cancelled.

### Admins
- Create, edit and delete events (unique event code enforced).
- Add seats to an event.

## Tech stack
- **Backend:** Node.js, TypeScript (strict), Express, Prisma, PostgreSQL, Zod, bcryptjs, jsonwebtoken, Jest, Supertest
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, Vitest, React Testing Library
- **Infrastructure:** GitHub Actions CI, Neon (PostgreSQL), Render (API), Vercel (frontend)

## Highlights
- **No overselling.** Booking and cancelling run in database transactions with conditional updates, and the database has a `seatsAvailable >= 0` check. Parallel booking tests confirm seats never go negative.
- **Price snapshot.** Each booking stores the ticket price at the time of booking, so later price changes don't alter old totals. Money uses `DECIMAL(10,2)`, not floating point.
- **Testable time rules.** An injectable `Clock` makes the "event already started" rules easy to test at their boundaries.
- **Layered, SOLID backend.** Routes call controllers, controllers call services (all business rules), and services call repositories (database access) through interfaces.
- **Tests written first.** The git history shows failing tests committed before the implementation. CI runs lint, build, migrations and the full test suite on every push.
- **Deployed and seeded**, with an idempotent admin seed script.

## Business rules

| Rule | Behaviour |
| --- | --- |
| Unique event code | Creating or updating an event with an existing code is rejected (`409 EVENT_CODE_EXISTS`). Codes are trimmed and case-insensitive. |
| Ticket count | Must be a whole number from 1 up to the seats available. Otherwise rejected with a clear error and seats are unchanged. |
| No past events | An event that has started cannot be booked (`409 EVENT_ALREADY_STARTED`). |
| Booking record | Stores user, event, tickets, total price (price at booking x tickets), booking time and status (confirmed or cancelled). |
| Cancellation | Only the booking's owner, only before the event starts. Seats are returned once, and a booking cannot be cancelled twice. |

## API summary
Full endpoint reference, schemas and error codes: [docs/API.md](docs/API.md).

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /api/health` | Public | Database connectivity health check |
| `POST /api/auth/register` | Public | Register a user |
| `POST /api/auth/login` | Public | Log in and get a token |
| `GET /api/events` | Logged in | List upcoming events |
| `GET /api/events/search` | Logged in | Search by name, venue, category, date range, price range |
| `POST /api/events` | Admin | Create event |
| `PUT /api/events/:id` | Admin | Update event |
| `DELETE /api/events/:id` | Admin | Delete event |
| `POST /api/events/:id/add-seats` | Admin | Add seats |
| `POST /api/events/:id/book` | Logged in | Book tickets |
| `GET /api/bookings/me` | Logged in | My bookings |
| `POST /api/bookings/:id/cancel` | Owner | Cancel a booking |

## Assumptions
The PDF did not specify these, so I chose them (recorded in [docs/DECISIONS.md](docs/DECISIONS.md)):
- Admin accounts are created only by the seed script. Registration always creates a normal user.
- An event that has bookings cannot be deleted (`409 EVENT_HAS_BOOKINGS`).
- Lists and search show upcoming events only.
- Event seats can only change through booking, cancelling and add-seats, not through the edit form.

## Project structure

```text
Event_Booking_System/
├── backend/
│   ├── prisma/                # schema, migrations, admin seed
│   ├── src/
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── repositories/
│   │   └── validators/ middleware/ utils/ config/
│   └── tests/                 # unit + integration (real PostgreSQL)
├── frontend/src/              # api, components, context, pages, utils
├── docs/                      # API.md, DECISIONS.md, screenshots, test-report
├── prompts/                   # AI chat history, as exported
└── .github/workflows/         # CI
```

## Run locally
**Prerequisites:** Node.js 20+, PostgreSQL 15+ with two databases (one for development, one for tests).

### Backend
```bash
cd backend
npm install
cp .env.example .env            # on Windows: copy .env.example .env
# edit .env: DATABASE_URL, DATABASE_URL_TEST, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npx prisma generate
npx prisma migrate deploy
npm run seed                    # creates the admin user
npm run dev                     # http://localhost:4000
```

To apply migrations to the test database (`DATABASE_URL_TEST`):
```powershell
cd backend
node -e "require('dotenv').config(); require('child_process').execSync('npx prisma migrate deploy', { stdio: 'inherit', env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL_TEST } });"
```

### Frontend
```bash
cd frontend
npm install
cp .env.example .env            # on Windows: copy .env.example .env
# set VITE_API_URL=http://localhost:4000/api
npm run dev
```

### Tests
```bash
cd backend && npm run test:cov    # unit + integration tests with coverage
cd frontend && npm test           # component tests
```

Results from my last run:

| Suite | Result |
| --- | --- |
| Backend | 18 suites, 96 tests passed, 93.98% statement coverage (100% in `src/services/`) |
| Frontend | 5 files, 17 tests passed |

Saved reports are in [docs/test-report](docs/test-report). CI also runs these on every push.

## My AI Usage

### Tools
- **Claude (claude.ai):** planning. It helped me turn the assessment PDF into numbered requirements and a task order, draft the working rules in `AGENTS.md`, and guide the deployment.
- **Google Antigravity (model: Gemini):** code generation inside the repository, one task at a time, following `AGENTS.md`. Every commit it contributed to carries a `Co-authored-by` trailer.

### How I worked
- I wrote the process: the task order, TDD rules (failing tests first, then code, then refactor), the architecture, and the requirement checklist.
- I ran one task at a time, read the output, ran the tests, and answered review questions about each task before moving on.
- I made the decisions the PDF left open (see [Assumptions](#assumptions)).
- I set up the Neon database, Render and Vercel deployments, created the admin account and demo data, and tested the live app.

### Reflection
AI made development much easier. It created files, configured TypeScript, ESLint, Jest and Prettier, and wrote repetitive code such as controllers, validators and test setup. That saved a lot of time and let me focus on the business rules (unique event code, ticket limits, past events, cancellation) and on checking that each one matched the PDF.

Working in small TDD tasks helped me: I could see a test fail first and then pass, so I knew each rule really worked.

AI was not always right, and I still had to check its work. For instance, the integration tests shared one database and failed at random when run in parallel until Jest was configured to run them one at a time (`maxWorkers: 1`).

Next time I would write more of the core rules myself first and use AI mainly for review, boilerplate and debugging. I also learned that clear rules for the AI (`AGENTS.md`) and reviewing every task give better results than asking for everything at once.
