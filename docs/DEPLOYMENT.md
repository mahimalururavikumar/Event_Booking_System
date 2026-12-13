# Deployment Guide (Neon + Render + Vercel)

Follow these steps to deploy the Event Ticket Booking System with automatic deploys from `main`.

## 1. PostgreSQL Database (Neon)
1. Sign in to [Neon](https://neon.tech) and create a new project (e.g., `event-booking`).
2. Copy the **Connection String** (e.g., `postgresql://user:pass@ep-xxx.region.aws.neon.tech/neondb?sslmode=require`).

## 2. Backend API (Render)
1. Sign in to [Render](https://render.com) -> **New** -> **Web Service** -> connect `mahimalururavikumar/Event_Booking_System`.
2. Configure the service:
   - **Branch:** `main` (Auto-Deploy: **Yes**)
   - **Root Directory:** `backend`
   - **Build Command:** `npm ci && npx prisma generate && npm run build`
   - **Start Command:** `npx prisma migrate deploy && npm start`
3. Set **Environment Variables**:
   - `NODE_ENV=production`
   - `PORT=4000` (or Render's injected `PORT`)
   - `DATABASE_URL=<your-neon-connection-string>`
   - `JWT_SECRET=<strong-random-32+-char-secret>`
   - `JWT_EXPIRES_IN=1h`
   - `CORS_ORIGIN=https://<your-vercel-app>.vercel.app` (update once Vercel URL is created)
   - `ADMIN_EMAIL=<your-admin-email>`
   - `ADMIN_PASSWORD=<strong-admin-password>`
4. Deploy and wait for `GET /api/health` (`https://<your-render-app>.onrender.com/api/health`) to return `{"status":"ok"}`.
5. Seed the admin user once using Render **Shell** (or locally against `DATABASE_URL` once):
   ```bash
   npm run seed
   ```

## 3. Frontend SPA (Vercel)
1. Sign in to [Vercel](https://vercel.com) -> **Add New Project** -> import `mahimalururavikumar/Event_Booking_System`.
2. Configure the project:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - *(SPA routing is handled by `frontend/vercel.json`.)*
3. Set **Environment Variable**:
   - `VITE_API_URL=https://<your-render-app>.onrender.com/api`
4. Deploy (Vercel auto-deploys on every push to `main`).
5. Copy your live Vercel URL (`https://<your-vercel-app>.vercel.app`), set `CORS_ORIGIN` on Render to that exact origin (no trailing slash), and redeploy Render if needed.

## 4. Update README
Add your live URLs to the **Live Deployment** section of `README.md` and commit.
