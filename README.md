# 🎟️ MarqueeBook — Ticket Booking System

A full-stack ticket booking platform for movies and concerts: live seat maps, TTL-based seat holds with automatic release, FIFO waitlists with automatic seat reassignment on cancellation, and QR-coded email tickets.

> **Honesty note:** This code was generated in an AI sandbox with no internet access, so `npm install` and a live run could not be executed here. Every file was hand-reviewed for correctness, but treat the first `npm install` / `docker-compose up` on your machine as the real first test — see [Known Risk Areas](#known-risk-areas--first-run-checklist) below for what to check if something doesn't boot cleanly.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React (Vite) + TypeScript + Tailwind CSS + Socket.io-client |
| Backend | Node.js + Express + TypeScript |
| Database | PostgreSQL |
| Cache / Locking | Redis + Redlock |
| Real-time | Socket.io |
| Email | Nodemailer (SMTP — Ethereal/Gmail/Resend compatible) |
| QR Codes | `qrcode` npm package |

---

## Quick Start (Docker — recommended)

```bash
git clone <this-repo>
cd ticket-booking-system

# Copy env files (defaults work out of the box for local docker-compose)
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

docker-compose up --build
```

This starts Postgres, Redis, the backend API (port 4000), and the frontend (port 5173).

**First-time only** — apply the schema and seed demo data:

```bash
docker-compose exec backend npm run migrate
docker-compose exec backend npm run seed
```

Then open **http://localhost:5173**.

### Seeded demo accounts (password for all: `Password@123`)
| Role | Email |
|---|---|
| Admin | admin@example.com |
| Organiser | organiser@example.com |
| Customer | customer@example.com |

A demo venue ("Grand Cinema Hall", 5 rows × 8 seats, Premium/Standard categories) and one event ("Inception - IMAX Screening") are pre-created.

---

## Manual Setup (without Docker)

**Prerequisites:** Node.js 20+, PostgreSQL 16, Redis 7.

```bash
# 1. Database
createdb ticket_booking

# 2. Backend
cd backend
npm install
cp .env.example .env   # edit DATABASE_URL / REDIS_URL if not using localhost defaults
npm run migrate
npm run seed
npm run dev             # http://localhost:4000

# 3. Frontend (separate terminal)
cd frontend
npm install
cp .env.example .env
npm run dev              # http://localhost:5173
```

---

## Environment Variables

### Backend (`backend/.env`)
```
PORT=4000
CLIENT_URL=http://localhost:5173
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/ticket_booking
REDIS_URL=redis://localhost:6379
JWT_ACCESS_SECRET=<change me>
JWT_REFRESH_SECRET=<change me>
SEAT_HOLD_TTL_SECONDS=600
WAITLIST_OFFER_TTL_SECONDS=900
SMTP_HOST=smtp.ethereal.email
SMTP_PORT=587
SMTP_USER=<your smtp user>
SMTP_PASS=<your smtp pass>
APP_PUBLIC_URL=http://localhost:5173
```

For email testing without a real SMTP account, create a free throwaway inbox at **https://ethereal.email** and paste the generated credentials into `SMTP_USER` / `SMTP_PASS` — sent mail (including the QR ticket) will appear in Ethereal's web inbox rather than a real mailbox. For production, swap in Gmail (App Password), Resend, or SendGrid SMTP credentials.

### Frontend (`frontend/.env`)
```
VITE_API_URL=http://localhost:4000/api
VITE_SOCKET_URL=http://localhost:4000
```

---

## Database Schema

Full DDL lives in `backend/src/db/schema.sql`. Key tables:

- `users` — role-based (`ADMIN` / `ORGANISER` / `CUSTOMER`)
- `venues`, `seat_categories`, `venue_seats` — static seating layout
- `events`, `event_category_pricing` — shows tied to a venue with per-category prices
- `show_seats` — **the live seat map**: one row per seat per event, carrying `status` (`AVAILABLE`/`HELD`/`BOOKED`), `held_by`, `hold_expires_at`
- `bookings`, `booking_seats` — confirmed/cancelled bookings and their seats
- `waitlist_entries` — FIFO queue per (event, category), with `offer_token` / `offer_expires_at` for the time-limited claim flow

Run `npm run migrate` (in `backend/`) to apply it — the script is idempotent (`IF NOT EXISTS` / exception-guarded `CREATE TYPE`), safe to re-run.

---

## Seat Hold, Concurrency & Waitlist Logic

See **[SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md)** for the full write-up. Short version:

- **Seat hold TTL:** enforced in Postgres (`hold_expires_at`), mirrored in Redis for instant expiry notification; a 30s cron sweep is the fallback safety net.
- **Concurrency:** Redis Redlock (fast-fail distributed lock) + Postgres `SELECT ... FOR UPDATE` (authoritative row lock) — two independent layers.
- **Waitlist:** strict FIFO per category via `joined_at` ordering + `FOR UPDATE SKIP LOCKED` so concurrent cancellations never double-offer the same seat.
- **Offer expiry escalation:** a second worker sweeps expired offers every 20s, releases the seat, and cascades the offer to the next person in line — recursively, until claimed or the queue empties.

---

## API Reference

Base URL: `http://localhost:4000/api`. All protected routes require `Authorization: Bearer <accessToken>`.

### Auth
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Register (name, email, password, role) |
| POST | `/auth/login` | Public | Login → access + refresh tokens |
| POST | `/auth/refresh` | Public | Exchange refresh token for new access token |
| GET | `/auth/me` | Authed | Current user profile |

### Venues (Admin)
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/venues` | Admin | Create venue with seat layout & categories |
| GET | `/venues` | Public | List venues |
| GET | `/venues/:id` | Public | Venue detail with categories + seat layout |

### Events (Organiser)
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/events` | Organiser | Create event with per-category pricing |
| GET | `/events?category=&date=&venueId=` | Public | Browse/filter events |
| GET | `/events/:id` | Public | Event detail + pricing |

### Seat Map (Customer)
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/seatmap/:eventId` | Public | Live seat map (status per seat) |
| POST | `/seatmap/hold` | Customer | Hold one or more seats (10 min TTL) |
| POST | `/seatmap/release` | Customer | Release a held seat early |

### Bookings (Customer)
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/bookings` | Customer | Confirm booking for held seats → QR + email |
| GET | `/bookings/my` | Customer | Booking history |
| POST | `/bookings/:id/cancel` | Customer | Cancel → triggers waitlist auto-assignment |

### Waitlist (Customer)
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/waitlist` | Customer | Join waitlist for a sold-out category |
| GET | `/waitlist/my` | Customer | My waitlist entries |
| GET | `/waitlist/offer/:token` | Authed | Resolve a time-limited offer link |

### Analytics (Organiser)
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/analytics/dashboard` | Organiser | Booking summary + revenue per event |
| GET | `/analytics/events/:eventId` | Organiser | Category-level breakdown + waitlist counts |

### Real-time (Socket.io)
- Client emits `join_event_room` / `leave_event_room` with an `eventId`.
- Server emits `seat_status_changed` → `{ showSeatId, status, holdExpiresAt? }` to everyone in that event's room.

---

## Project Structure

```
ticket-booking-system/
├── backend/         Express + TypeScript API, workers, DB schema
├── frontend/        React + Vite + TypeScript + Tailwind
├── docker-compose.yml
├── README.md
└── SYSTEM_DESIGN.md
```

Full tree is in each folder; backend follows a module-per-domain layout (`modules/auth`, `modules/seatmap`, `modules/waitlist`, etc.), each with `.controller / .service / .routes / .schema`.

---

## Known Risk Areas / First-Run Checklist

Since this couldn't be executed before delivery, check these first if something fails:

1. **`npm install` in both `backend/` and `frontend/`** — dependency versions were pinned to versions believed current; if npm reports a resolution conflict, relax the offending version in `package.json`.
2. **`redlock` package API** — v5 beta's constructor/TS types have shifted across pre-releases; if TypeScript complains about the `Redlock` constructor in `backend/src/config/redlock.ts`, check the installed version's docs — the cast `as unknown as any` on the Redis client was added defensively for this reason.
3. **Redis keyspace notifications** — `enableKeyspaceNotifications()` runs `CONFIG SET notify-keyspace-events Ex` at startup; some managed Redis providers (e.g. certain AWS ElastiCache configurations) block `CONFIG SET` for non-admin users. If so, the seat-hold auto-release still works via the 30-second DB sweep fallback, just less instantly.
4. **SMTP** — without valid `SMTP_USER`/`SMTP_PASS`, email sending will fail silently (logged, not thrown — bookings still succeed). Use Ethereal for a zero-setup test inbox.
5. **`node-pg-migrate` was removed from the final script** in favor of a simpler direct `schema.sql` runner (`npm run migrate` → `src/db/migrate.ts`) for reliability; if you'd prefer versioned migrations for a real production rollout, wrap `schema.sql`'s statements into `node-pg-migrate` migration files.

---

## Deployment Notes

- **Backend:** Render/Railway (Docker or Node buildpack) + managed Postgres + managed Redis (Upstash/Redis Cloud both support keyspace notifications).
- **Frontend:** Vercel/Netlify — set `VITE_API_URL`/`VITE_SOCKET_URL` to your deployed backend's public URL, and set the backend's `CLIENT_URL` to match your frontend's deployed origin (required for CORS + Socket.io).
