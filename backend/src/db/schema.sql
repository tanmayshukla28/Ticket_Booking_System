-- ============================================================
-- EXTENSIONS
-- ============================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- USERS & ROLES
-- ============================================================
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('ADMIN', 'ORGANISER', 'CUSTOMER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS users (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name            VARCHAR(120) NOT NULL,
    email           VARCHAR(255) UNIQUE NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    role            user_role NOT NULL DEFAULT 'CUSTOMER',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- VENUES & SEAT LAYOUT
-- ============================================================
CREATE TABLE IF NOT EXISTS venues (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    admin_id        UUID NOT NULL REFERENCES users(id),
    name            VARCHAR(150) NOT NULL,
    address         TEXT,
    total_rows      INT NOT NULL,
    total_columns   INT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS seat_categories (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    venue_id        UUID NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
    name            VARCHAR(50) NOT NULL,
    color_code      VARCHAR(7) DEFAULT '#999999',
    UNIQUE (venue_id, name)
);

CREATE TABLE IF NOT EXISTS venue_seats (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    venue_id        UUID NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
    category_id     UUID NOT NULL REFERENCES seat_categories(id),
    row_label       VARCHAR(5) NOT NULL,
    seat_number     INT NOT NULL,
    UNIQUE (venue_id, row_label, seat_number)
);

-- ============================================================
-- EVENTS / SHOWS
-- ============================================================
CREATE TABLE IF NOT EXISTS events (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organiser_id    UUID NOT NULL REFERENCES users(id),
    venue_id        UUID NOT NULL REFERENCES venues(id),
    title           VARCHAR(200) NOT NULL,
    description     TEXT,
    category        VARCHAR(20) NOT NULL DEFAULT 'MOVIE',
    event_date      DATE NOT NULL,
    start_time      TIME NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS event_category_pricing (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id        UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    category_id     UUID NOT NULL REFERENCES seat_categories(id),
    price           NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    UNIQUE (event_id, category_id)
);

-- ============================================================
-- SHOW SEAT STATUS
-- ============================================================
DO $$ BEGIN
  CREATE TYPE seat_status AS ENUM ('AVAILABLE', 'HELD', 'BOOKED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS show_seats (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id        UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    venue_seat_id   UUID NOT NULL REFERENCES venue_seats(id),
    status          seat_status NOT NULL DEFAULT 'AVAILABLE',
    held_by         UUID REFERENCES users(id),
    hold_expires_at TIMESTAMPTZ,
    version         INT NOT NULL DEFAULT 0,
    UNIQUE (event_id, venue_seat_id)
);

CREATE INDEX IF NOT EXISTS idx_show_seats_hold_expiry
    ON show_seats (hold_expires_at)
    WHERE status = 'HELD';

CREATE INDEX IF NOT EXISTS idx_show_seats_event_status
    ON show_seats (event_id, status);

-- ============================================================
-- BOOKINGS
-- ============================================================
DO $$ BEGIN
  CREATE TYPE booking_status AS ENUM ('CONFIRMED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS bookings (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_reference   VARCHAR(20) UNIQUE NOT NULL,
    customer_id         UUID NOT NULL REFERENCES users(id),
    event_id            UUID NOT NULL REFERENCES events(id),
    total_amount        NUMERIC(10,2) NOT NULL,
    status              booking_status NOT NULL DEFAULT 'CONFIRMED',
    qr_code_data_url    TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    cancelled_at        TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS booking_seats (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_id      UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    show_seat_id    UUID NOT NULL REFERENCES show_seats(id),
    price           NUMERIC(10,2) NOT NULL,
    UNIQUE (show_seat_id)
);

-- ============================================================
-- WAITLIST
-- ============================================================
DO $$ BEGIN
  CREATE TYPE waitlist_status AS ENUM ('WAITING', 'OFFERED', 'EXPIRED', 'CONVERTED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS waitlist_entries (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id            UUID NOT NULL REFERENCES events(id),
    category_id         UUID NOT NULL REFERENCES seat_categories(id),
    customer_id         UUID NOT NULL REFERENCES users(id),
    status              waitlist_status NOT NULL DEFAULT 'WAITING',
    offered_show_seat_id UUID REFERENCES show_seats(id),
    offer_token         VARCHAR(64),
    offer_expires_at    TIMESTAMPTZ,
    joined_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (event_id, category_id, customer_id)
);

CREATE INDEX IF NOT EXISTS idx_waitlist_fifo
    ON waitlist_entries (event_id, category_id, joined_at)
    WHERE status = 'WAITING';

CREATE INDEX IF NOT EXISTS idx_waitlist_offer_expiry
    ON waitlist_entries (offer_expires_at)
    WHERE status = 'OFFERED';

-- ============================================================
-- SEED: default admin user (password: Admin@123, bcrypt hashed at seed time)
-- ============================================================
