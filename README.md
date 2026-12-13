# Event Ticket Booking System

[![CI](https://github.com/mahimalururavikumar/Event_Booking_System/actions/workflows/ci.yml/badge.svg)](https://github.com/mahimalururavikumar/Event_Booking_System/actions/workflows/ci.yml)

A full-stack Event Ticket Booking System built with strict Test-Driven Development (Red–Green–Refactor), clean layered architecture (SOLID), transactional PostgreSQL seat management, and a responsive React + Tailwind CSS frontend.

## Live Deployment
- **Frontend:** *(add your Vercel URL after following [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md))*
- **Backend API:** *(add your Render URL + `/api/health` after following [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md))*

## Features
- **Authentication & RBAC:** Public user registration (`USER` role enforced) and login returning signed JWTs (`sub`, `role`, `exp`); protected API routes with `authenticate` and `requireAdmin` guards; idempotent CLI admin seeding.
- **Event Management (Admin):** Create, update (partial or full, excluding `seatsAvailable`), delete (blocked with `409 EVENT_HAS_BOOKINGS` if bookings exist), and atomically add seats (`POST /api/events/:id/add-seats`). Enforces case- and whitespace-insensitive unique event codes (`409 EVENT_CODE_EXISTS`).
- **Event Discovery & Search:** List upcoming events (`dateTime > now`) sorted ascending, including sold-out events; search by `name`, `venue`, `category`, inclusive date range (`from`/`to`), and inclusive price range (`minPrice`/`maxPrice`).
- **Ticket Booking & Cancellation:** Transactional booking with conditional seat decrement (`WHERE "seatsAvailable" >= tickets`), PostgreSQL `CHECK ("seatsAvailable" >= 0)` constraint, price-per-ticket snapshot (`Prisma.Decimal`), and injectable `Clock` timestamps. Owners can cancel confirmed bookings before event start (`POST /api/bookings/:id/cancel`) with idempotent seat return (`WHERE status = 'CONFIRMED'`).
- **Responsive SPA:** Login/register forms, upcoming events dashboard with debounced filters, clamped booking stepper dialog, "My Bookings" page with server-derived `canCancel` controls, and Admin Console.

## Tech Stack
- **Backend:** Node.js 22, TypeScript (strict), Express 5, Prisma ORM + PostgreSQL, Zod, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, Jest + `ts-jest` + Supertest, ESLint + Prettier.
- **Frontend:** Vite, React 19, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), React Router, Vitest + React Testing Library, `oxlint`.
- **CI/CD:** GitHub Actions (`.github/workflows/ci.yml`) with PostgreSQL 16 service container.

## Architecture & Folder Structure
The backend follows strict dependency-inverted layering (`route -> controller -> service -> repository`):
- **Routes & Validators:** Express routers + Zod `.strict()` boundary validation.
- **Controllers:** HTTP request/response translation only.
- **Services:** All business rules, injecting repository interfaces and `Clock` (never calling `new Date()` directly in business logic).
- **Repositories:** Prisma queries, error mapping (`P2002`, `P2003`, `P2025`), and atomic `$transaction` updates.

```text
Event_Booking_System/
├── .github/workflows/ci.yml
├── backend/
│   ├── prisma/                # schema.prisma, migrations/, seed.ts
│   ├── src/
│   │   ├── config/            # Zod-validated env.ts
│   │   ├── controllers/       # authController, eventController, bookingController
│   │   ├── middleware/        # authenticate, requireAdmin, validate, errorHandler
│   │   ├── repositories/      # userRepository, eventRepository, bookingRepository
│   │   ├── routes/            # authRoutes, eventRoutes, bookingRoutes
│   │   ├── services/          # authService, eventService, bookingService
│   │   ├── types/             # Express Request augmentation
│   │   ├── utils/             # clock, errors, jwt, password, prisma
│   │   ├── validators/        # authSchemas, eventSchemas, bookingSchemas
│   │   ├── app.ts             # createApp(deps)
│   │   └── server.ts          # HTTP bootstrap & graceful shutdown
│   └── tests/
│       ├── helpers/           # db reset, authHelper, FakeClock, fake repositories
│       ├── unit/              # service & middleware unit tests
│       └── integration/       # Supertest suites against real PostgreSQL test DB
├── frontend/
│   ├── src/
│   │   ├── api/               # client, authApi, eventApi, bookingApi
│   │   ├── components/        # Navbar, EventCard, EventFilters, BookDialog, etc.
│   │   ├── context/           # AuthContext, authContextStore, useAuth
│   │   ├── pages/             # LoginPage, RegisterPage, EventsPage, MyBookingsPage, AdminPage
│   │   ├── utils/             # formatDateTime, formatPrice, datetime-local helpers
│   │   ├── App.tsx
│   │   └── main.tsx
│   └── tests/                 # Vitest + React Testing Library suites
├── docs/
│   ├── API.md
│   ├── DECISIONS.md
│   ├── screenshots/
│   └── test-report/
└── prompts/
```

## API Summary
Full endpoint specifications, validation rules, error codes, and example payloads are documented in [docs/API.md](docs/API.md).

| Method & Path | Access | Purpose |
| --- | --- | --- |
| `GET /api/health` | Public | Database connectivity health check |
| `POST /api/auth/register` | Public | Register a `USER` account |
| `POST /api/auth/login` | Public | Authenticate and receive JWT + user |
| `GET /api/events` | Authenticated | List upcoming events (`dateTime > now`) |
| `GET /api/events/search` | Authenticated | Search upcoming events with filters |
| `POST /api/events` | `ADMIN` | Create event (enforces unique code) |
| `PUT /api/events/:id` | `ADMIN` | Update event details (excluding seats) |
| `DELETE /api/events/:id` | `ADMIN` | Delete event (blocked if it has bookings) |
| `POST /api/events/:id/add-seats` | `ADMIN` | Increment `seatsAvailable` |
| `POST /api/events/:id/book` | Authenticated | Book tickets atomically in a transaction |
| `GET /api/bookings/me` | Authenticated | List caller's bookings with `canCancel` |
| `POST /api/bookings/:id/cancel` | Authenticated (owner) | Cancel confirmed booking before start |

## Assumptions
Recorded in [docs/DECISIONS.md](docs/DECISIONS.md):
1. **Monetary Representation:** Monetary fields (`price`, `pricePerTicket`, `totalPrice`) use PostgreSQL `DECIMAL(10, 2)` and `Prisma.Decimal` arithmetic to avoid IEEE-754 floating-point drift, serialized as numbers at the JSON boundary.
2. **Register Payload Shape:** `POST /api/auth/register` returns `{ "user": { id, name, email, role } }` to match `{ "token", "user" }` from `POST /api/auth/login`.
3. **Admin Provisioning:** `ADMIN` accounts are provisioned exclusively via the idempotent seed script (`npm run seed`) using `ADMIN_EMAIL` and `ADMIN_PASSWORD`; self-registration always assigns `USER`.
4. **Deleting Booked Events:** `DELETE /api/events/:id` rejects deletion with `409 EVENT_HAS_BOOKINGS` when bookings exist for the event, preserving booking and price-snapshot history.

*(Review and finalize the **Decision** and **Reason** lines in [docs/DECISIONS.md](docs/DECISIONS.md) in your own words if needed.)*

## Local Setup

### Prerequisites
- Node.js 20+ (tested on Node v22.21.0)
- PostgreSQL 15+ running locally (configured on port `5433` with databases `event_booking_dev` and `event_booking_test`)

### 1. Backend Setup
```powershell
cd backend
npm install
copy .env.example .env
# Edit backend/.env with your PostgreSQL credentials (port 5433), JWT_SECRET, and ADMIN_* values
npx prisma generate
npx prisma migrate deploy
npm run seed
npm run dev
```
To apply migrations to the PostgreSQL test database (`DATABASE_URL_TEST`):
```powershell
cd backend
node -e "require('dotenv').config(); require('child_process').execSync('npx prisma migrate deploy', { stdio: 'inherit', env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL_TEST } });"
```

### 2. Frontend Setup
```powershell
cd frontend
npm install
copy .env.example .env
# Ensure VITE_API_URL=http://localhost:4000/api in frontend/.env
npm run dev
```

### 3. Running Tests & Checks
```powershell
# Backend (lint, build, unit + integration tests against event_booking_test with coverage)
cd backend
npm run lint
npm run build
npm run test:cov

# Frontend (oxlint, TypeScript + Vite build, Vitest + React Testing Library)
cd frontend
npm run lint
npm run build
npm test
```

## Screenshots
Capture screenshots of the running app into `docs/screenshots/` using these filenames:
1. `docs/screenshots/01-login.png` — Sign-in / Register page
2. `docs/screenshots/02-events-dashboard.png` — Upcoming events grid with search/filter bar and status badges
3. `docs/screenshots/03-book-dialog.png` — Booking confirmation modal with ticket stepper and live total
4. `docs/screenshots/04-my-bookings.png` — My Bookings list showing `CONFIRMED`/`CANCELLED` badges and `Cancel booking` control
5. `docs/screenshots/05-admin-console.png` — Admin Console with create form, edit/delete actions, and add-seats controls

![Login Page](docs/screenshots/01-login.png)
![Events Dashboard](docs/screenshots/02-events-dashboard.png)
![Book Tickets Dialog](docs/screenshots/03-book-dialog.png)
![My Bookings](docs/screenshots/04-my-bookings.png)
![Admin Console](docs/screenshots/05-admin-console.png)

## Test Report
Full saved reports: [docs/test-report/backend-test-report.md](docs/test-report/backend-test-report.md) and [docs/test-report/frontend-test-report.md](docs/test-report/frontend-test-report.md).

### Backend (`npm run test:cov`)
- **Test Suites:** 18 passed, 18 total (unit + real PostgreSQL integration + concurrency tests)
- **Tests:** 96 passed, 96 total
- **Coverage:** **93.98% statements** | **83.09% branches** | **95.23% functions** | **93.92% lines**
- **`src/services/` coverage:** **100% statements / 100% lines** (threshold >= 90%)

### Frontend (`npm test`)
- **Lint (`oxlint`):** 0 warnings, 0 errors
- **Build (`tsc -b && vite build`):** Passed
- **Test Files:** 5 passed, 5 total (`vitest run`)
- **Tests:** 16 passed, 16 total

## My AI Usage

### Tools Used
- **Claude:** Drafted the initial `AGENTS.md` task roadmap and engineering rules (`3ce9d20`).
- **Google Antigravity:** Pair-programmed across backend and frontend tasks (`T0`–`T19`), generating RED tests, layered implementations, CI config, and documentation under `Co-authored-by: Google Antigravity <AI@users.noreply.github.com>`.

### Summary by Area (from `git log --grep "Co-authored-by"`)
- **Repo, App Skeleton & CI (`c190b13`..`f984aec`, `3478d4a`):** Backend TypeScript/Jest/ESLint/Prettier setup, Prisma schema + `CHECK` constraint migration, `errorHandler`, `Clock`, and GitHub Actions CI.
- **Auth & RBAC (`f8a2724`..`0ea2c56`):** User registration, login, JWT signing/verification, `authenticate`/`requireAdmin` middleware, and idempotent admin seed.
- **Events & Search (`bcdcc15`..`3fee02f`):** Admin event CRUD, unique normalized event-code enforcement (`B1`), upcoming listing, multi-filter search, and atomic `add-seats`.
- **Bookings & Concurrency Hardening (`ba02537`..`7e7709a`):** Transactional booking with price snapshots, `my bookings` (`canCancel`), transactional cancellation (`B5`), parallel race tests, JSON hardening, and `docs/API.md`.
- **Frontend SPA (`9571853`..`85f0b0f`):** Vite + React + Tailwind v4 app, auth/routing guards, events dashboard + filters + booking dialog, My Bookings, Admin Console, skeleton loaders, and accessibility/keyboard polish.
- **Human-authored / manual commits:** Initial repository setup (`9c229ef`), root `README.md` placement (`fb4992c`), local PostgreSQL `.env` configuration, and task progression/rule overrides.

### Reflection
<!-- TODO: Write your own reflection paragraphs here in your own words (what worked well, what you verified/adjusted, and lessons learned). -->
