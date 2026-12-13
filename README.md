# Bookwise

A multi-business appointment booking platform: customers view available times
and book without an account; owners manage services, working hours, closures,
and appointments from a calendar.

**Stack:** Next.js (App Router) · TypeScript · PostgreSQL · Drizzle ORM · Tailwind CSS · Vitest

**Tooling:** pnpm workspaces · Turborepo · Biome

## Status

Complete and tested locally, **not deployed** — there is no hosted demo. The
setup below starts an embedded PostgreSQL and all three apps on your own
machine; the seeded businesses, services and appointments are
**development-only sample data**, never production content.

## Portfolio highlights

- **Authentication & roles** — owner sessions (hashed tokens in http-only
  cookies), scrypt password hashing, server-side authorization on every owner
  action (scoped to *their* business). Customers are guest-only by design.
- **Date/time logic** — a pure availability engine that computes bookable
  slots from weekly hours, timezone rules (including DST gaps and repeated
  hours), lead time, booking horizon, one-off closures, and existing bookings.
- **Validation** — Zod schemas on every form and API input; availability is
  re-checked server-side at booking time (the client is never trusted).
- **Booking conflicts** — a PostgreSQL GiST **exclusion constraint**
  (`EXCLUDE USING gist (business_id WITH =, tstzrange(start_at, end_at) WITH &&)`
  `WHERE status = 'confirmed'`) makes double-booking impossible at the database
  boundary, even under concurrent requests. Half-open ranges let back-to-back
  appointments touch.
- **Owner operations** — create, reschedule, cancel, and *reinstate* appointments
  from the calendar; every mutation re-validates availability server-side (the
  moving appointment excluded from its own busy set), and the exclusion
  constraint still guards overlaps. Destructive actions are two-step confirmed
  and every action reports via toast.

## Screenshots

**Public booking page — services, prices and live availability**

![Sharp Cuts Barbers booking page listing services, dates and available time slots](docs/screenshots/01-booking-page.jpeg)

**Slot selected — name, email and a single confirm click**

![Booking form with a selected time slot, name and email fields and a Book button](docs/screenshots/02-booking-form.jpeg)

**Confirmed — private cancel link with a server-enforced cutoff**

![Booking confirmation reading You're booked with appointment details and a Cancel appointment button](docs/screenshots/03-confirmation.jpeg)

**Owner calendar — the new booking among the day's appointments**

![Dark month calendar showing appointment chips on December 14, 15 and 16](docs/screenshots/04-owner-calendar.jpeg)

**Timezone and booking rules: 15-minute slots, 4-hour lead time**

![Business settings form with America/New_York timezone, slot interval and lead time](docs/screenshots/05-owner-business.jpeg)

**Services manager — duration, price and customer visibility**

![Add a service form with name, description, duration and price fields](docs/screenshots/06-owner-services.jpeg)

**Weekly hours with per-day open/closed control**

![Weekly schedule showing 9:00 AM to 7:00 PM opening hours for weekdays](docs/screenshots/07-owner-hours.jpeg)

**Marketing site — the third app in the monorepo**

![Bookwise homepage hero reading Book local services in seconds](docs/screenshots/08-marketing.jpeg)

## Architecture

A pnpm + Turborepo monorepo with three deployable apps and shared packages. The
scheduling domain and the database access are separate packages so they can be
tested and reviewed with no framework around them.

```text
apps/marketing/           the marketing website (no database)
  src/app/                /, /pricing, /features, /faq, /about, /legal/*
  src/components/         site header + footer

apps/business/            owner auth + calendar shell    (dev :3000)
  src/
    lib/
      auth.ts             sessions, scrypt password hashing
      validation.ts       Zod schemas for owner forms
      urls.ts             base URLs of the other apps
      actions/            Next.js server actions (auth, owner)
    app/
      page.tsx            redirect → marketing (or /calendar when signed in)
      (app)/              signed-in shell: fixed icon rail (logo · calendar · business · preferences)
        calendar/         month/week/day/year views — URL-driven with exactly one of
                          ?month=YYYY-MM | ?week=YYYY-MM-DD | ?day=YYYY-MM-DD | ?year=YYYY
                          (multi/invalid params 307 to a canonical URL); always-visible
                          appointments pane for the viewed period + details pane with
                          create/reschedule/cancel/reinstate actions
        business/         business details, hours + closures, services
        preferences/      theme (light/dark/system), profile, password, logout
      api/availability/   owner-scoped slot lists for the create/reschedule forms
      dashboard/          legacy URLs → redirect to /calendar or /business
      login/ signup/      owner auth
    components/           icon rail, month calendar, theme picker, action form, copy-link

apps/customer/            public booking experience, no auth   (dev :3002)
  src/app/
    page.tsx              "you followed a business link" fallback
    b/[slug]/             public business + service booking page
    booking/[token]/      confirmation + cancellation (capability link)
    api/availability/     availability JSON endpoint
  src/components/         booking widget, cancel button
  src/lib/actions/        booking server actions

packages/db/              @voidnside/db — Drizzle schema + client (single source of truth)
  src/schema.ts           tables (mirrors migrations/)
  src/client.ts           shared pg pool + drizzle instance
  migrations/             SQL migrations (source of truth for DDL)
  scripts/                migrate.mjs, seed.mjs

packages/booking/         @voidnside/booking — rules shared by both apps
  src/booking.ts          booking + cancellation rules (conflict-safe insert)
  src/validation.ts       booking-form schemas
  src/clock.ts            nowMs() — keeps render code pure

packages/availability/    @voidnside/availability — pure, no I/O
  src/timezone.ts         wall-clock ↔ UTC conversions (Intl-based, no deps)
  src/availability.ts     the availability engine
  src/__tests__/          timezone + availability test suites

turbo.json                dev/build/test/typecheck/lint task graph
biome.json                formatting + linting (replaces ESLint)
tsconfig.base.json        compiler options shared by every workspace
```

Cross-app links (calendar → booking page, marketing → signup, …) use base-URL
env vars — `BUSINESS_APP_URL`, `CUSTOMER_APP_URL`, `MARKETING_APP_URL` — with
localhost defaults for development. In production each app gets its own domain.

### Key decisions

| Decision | Rationale |
|---|---|
| Availability is **computed**, not stored | No slot tables to sync; always consistent with hours/closures/bookings |
| Timestamps stored in **UTC**, hours in **local minutes** | Correct across DST; business timezone drives display |
| Half-open intervals `[start, end)` | Back-to-back bookings are allowed; the constraint still blocks real overlaps |
| **Guest-only** customers | Zero-friction booking; cancellation via a 256-bit random token link (only its SHA-256 is stored) |
| Customer cancel cutoff **2 h**; owner cancel **anytime** | Matches the agreed rules; both enforced server-side |
| Statuses: `confirmed` / `cancelled` | Cancelled appointments drop out of the exclusion constraint and free the slot |

## Getting started

### 1. Prerequisites

- Node.js 20+ and pnpm
- Nothing else — the database ships with the repo (see below)

### 2. Configure

Copy the env templates and adjust if needed:

```bash
cp apps/business/.env.example apps/business/.env.local
cp apps/customer/.env.example apps/customer/.env.local
```

The defaults point at the embedded development database on `:5433`.

### 3. Install, migrate, seed

```bash
pnpm install
pnpm db:dev        # embedded PostgreSQL on :5433 — no system install; keep it running
pnpm db:migrate    # applies migrations/*.sql (tracked in schema_migrations)
pnpm db:seed       # demo businesses + services + appointments
```

`pnpm db:dev` stores its data under `.data/` (gitignored) and matches the
`btree_gist` and `pgcrypto` extensions the schema needs. Prefer your own
PostgreSQL 14+? Point `DATABASE_URL` in the `.env.local` files at it and skip
`db:dev` — everything else stays the same.

### 4. Run

```bash
pnpm dev            # all three apps: :3000 business · :3001 marketing · :3002 customer
pnpm test           # vitest in every workspace
pnpm typecheck      # tsc --noEmit in every workspace
pnpm lint           # biome check
pnpm format         # biome format --write (pnpm fix for lint + format)
pnpm build
```

### Demo accounts (from seed)

| Email | Password | Business |
|---|---|---|
| `sam@sharpcuts.dev` | `bookwise123` | Sharp Cuts Barbers (`:3002/b/sharp-cuts`) |
| `elena@learnright.dev` | `bookwise123` | LearnRight Tutoring (`:3002/b/learnright`) |

Public booking pages work without login. The marketing site lives on `:3001`,
the owner app on `:3000`.

## Booking rules (as implemented)

- Slot grid: every *N* minutes from opening (default 15, per business)
- Lead time: 60 min default (Sharp Cuts), 120 min (LearnRight)
- Horizon: 30 days (Sharp Cuts), 45 days (LearnRight)
- Slot must fit entirely before closing and must not overlap a closure,
  partial closure, or confirmed appointment
- Double-submission / race: second INSERT fails on the exclusion constraint →
  the UI shows "just booked by someone else"

## Testing strategy

Tests live with the code they cover:

- `packages/availability/src/__tests__/`
  - `timezone.test.ts` — wall↔UTC across EST/EDT, fractional and 45-minute
    offsets, DST gap/ambiguous times, calendar helpers
  - `availability.test.ts` — slot generation, intervals, closed days, lead time,
    horizon boundaries, busy overlaps (both sides), closures (full/partial),
    spring-forward and fall-back days, off-grid rejects
- `packages/booking/src/__tests__/`
  - `validation.test.ts` — email/date/start-ms/booking-form schemas (calendar
    dates, epoch bounds, trimming)
  - `cancellation.test.ts` — the 2-hour customer cutoff boundary and owner
    cancellation rules
- `apps/business/src/lib/__tests__/`
  - `auth.test.ts` — scrypt hash format, verify round-trip, tampered and
    malformed stored hashes
  - `calendar.test.ts` — calendar view model: URL param parsing (single valid
    param, precedence, redirects), date arithmetic, period matching, view
    switching, and titles

`pnpm test` runs them through Turborepo alongside any test in the apps.

## Tooling

- **Biome** formats and lints the whole repo (single quotes, 2-space indent,
  100 columns) and replaced the previous ESLint setup. `pnpm format` rewrites,
  `pnpm lint` only reports. Markdown and each app's `public/` are excluded.
- `noNonNullAssertion` is deliberately left off: the handful of `!` assertions
  in the codebase sit on validated input, and rewriting them is a behaviour
  decision rather than a formatting one.
- **Turborepo** caches `build`, `test`, `typecheck` and `lint` per workspace.
