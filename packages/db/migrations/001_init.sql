-- Bookwise initial schema
-- Times are stored as timestamptz (UTC instants). Working hours and schedule
-- exceptions are stored as minutes from local midnight in the business timezone.

CREATE EXTENSION IF NOT EXISTS btree_gist; -- for the GiST exclusion constraint below
CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid()

-- ---------------------------------------------------------------------------
-- Identity
-- ---------------------------------------------------------------------------

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  name          text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Opaque session tokens are stored hashed; the raw token lives only in the cookie.
CREATE TABLE sessions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

-- ---------------------------------------------------------------------------
-- Business configuration
-- ---------------------------------------------------------------------------

CREATE TABLE businesses (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id                uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name                    text NOT NULL,
  slug                    text NOT NULL UNIQUE,
  timezone                text NOT NULL DEFAULT 'America/New_York',
  booking_interval_minutes int NOT NULL DEFAULT 15
                            CHECK (booking_interval_minutes BETWEEN 5 AND 480),
  lead_time_minutes       int NOT NULL DEFAULT 60 CHECK (lead_time_minutes >= 0),
  horizon_days            int NOT NULL DEFAULT 30
                            CHECK (horizon_days BETWEEN 1 AND 365),
  created_at              timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX businesses_owner_idx ON businesses (owner_id);

CREATE TABLE services (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id      uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name             text NOT NULL,
  description      text NOT NULL DEFAULT '',
  duration_minutes int NOT NULL CHECK (duration_minutes BETWEEN 5 AND 1440),
  price_cents      int CHECK (price_cents IS NULL OR price_cents >= 0),
  is_active        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX services_business_idx ON services (business_id);

-- Recurring weekly hours. weekday: 0 = Sunday .. 6 = Saturday.
CREATE TABLE working_hours (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id   uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  weekday       int NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  open_minutes  int NOT NULL CHECK (open_minutes BETWEEN 0 AND 1439),
  close_minutes int NOT NULL CHECK (close_minutes BETWEEN 1 AND 1440),
  CHECK (close_minutes > open_minutes),
  UNIQUE (business_id, weekday)
);

-- One-off closures: a whole day (both null) or a partial day (both set).
CREATE TABLE schedule_exceptions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id   uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  date          date NOT NULL,
  start_minutes int CHECK (start_minutes IS NULL OR start_minutes BETWEEN 0 AND 1439),
  end_minutes   int CHECK (end_minutes IS NULL OR end_minutes BETWEEN 1 AND 1440),
  CHECK ((start_minutes IS NULL) = (end_minutes IS NULL)),
  CHECK (start_minutes IS NULL OR end_minutes > start_minutes),
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX schedule_exceptions_business_date_idx
  ON schedule_exceptions (business_id, date);

-- ---------------------------------------------------------------------------
-- Appointments
-- ---------------------------------------------------------------------------

CREATE TABLE appointments (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id       uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  service_id        uuid NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  status            text NOT NULL DEFAULT 'confirmed'
                      CHECK (status IN ('confirmed', 'cancelled')),
  customer_name     text NOT NULL,
  customer_email    text NOT NULL,
  -- SHA-256 of the raw cancellation token shown to the customer.
  cancel_token_hash text NOT NULL UNIQUE,
  start_at          timestamptz NOT NULL,
  end_at            timestamptz NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  cancelled_at      timestamptz,
  CHECK (end_at > start_at)
);
CREATE INDEX appointments_business_start_idx ON appointments (business_id, start_at);
CREATE INDEX appointments_service_idx ON appointments (service_id);

-- The core double-booking guard: two *confirmed* appointments for the same
-- business may never overlap. Half-open ranges [start, end) let back-to-back
-- bookings touch. Cancelled appointments drop out of the constraint (partial
-- index) and free their slot.
ALTER TABLE appointments ADD CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (
    business_id WITH =,
    tstzrange(start_at, end_at) WITH &&
  )
  WHERE (status = 'confirmed');
