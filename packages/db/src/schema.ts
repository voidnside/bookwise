import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// ---------------------------------------------------------------------------
// Identity
// ---------------------------------------------------------------------------

export const users = pgTable('users', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: text('name').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

// ---------------------------------------------------------------------------
// Business configuration
// ---------------------------------------------------------------------------

export const businesses = pgTable(
  'businesses',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    timezone: text('timezone').notNull().default('America/New_York'),
    bookingIntervalMinutes: integer('booking_interval_minutes').notNull().default(15),
    leadTimeMinutes: integer('lead_time_minutes').notNull().default(60),
    horizonDays: integer('horizon_days').notNull().default(30),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('businesses_owner_idx').on(t.ownerId),
    check('businesses_interval_ck', sql`${t.bookingIntervalMinutes} BETWEEN 5 AND 480`),
    check('businesses_horizon_ck', sql`${t.horizonDays} BETWEEN 1 AND 365`),
    check('businesses_lead_ck', sql`${t.leadTimeMinutes} >= 0`),
  ],
);

export const services = pgTable(
  'services',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    durationMinutes: integer('duration_minutes').notNull(),
    priceCents: integer('price_cents'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('services_business_idx').on(t.businessId),
    check('services_duration_ck', sql`${t.durationMinutes} BETWEEN 5 AND 1440`),
    check('services_price_ck', sql`${t.priceCents} IS NULL OR ${t.priceCents} >= 0`),
  ],
);

export const workingHours = pgTable(
  'working_hours',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    weekday: integer('weekday').notNull(), // 0 = Sunday .. 6 = Saturday
    openMinutes: integer('open_minutes').notNull(),
    closeMinutes: integer('close_minutes').notNull(),
  },
  (t) => [
    uniqueIndex('working_hours_business_weekday_uq').on(t.businessId, t.weekday),
    check('working_hours_weekday_ck', sql`${t.weekday} BETWEEN 0 AND 6`),
    check('working_hours_open_ck', sql`${t.openMinutes} BETWEEN 0 AND 1439`),
    check('working_hours_close_ck', sql`${t.closeMinutes} BETWEEN 1 AND 1440`),
    check('working_hours_order_ck', sql`${t.closeMinutes} > ${t.openMinutes}`),
  ],
);

export const scheduleExceptions = pgTable(
  'schedule_exceptions',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    date: date('date').notNull(),
    startMinutes: integer('start_minutes'),
    endMinutes: integer('end_minutes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('schedule_exceptions_business_date_idx').on(t.businessId, t.date),
    // Both null (whole day) or both set (partial block).
    check(
      'schedule_exceptions_pair_ck',
      sql`( ${t.startMinutes} IS NULL ) = ( ${t.endMinutes} IS NULL )`,
    ),
    check(
      'schedule_exceptions_order_ck',
      sql`${t.startMinutes} IS NULL OR ${t.endMinutes} > ${t.startMinutes}`,
    ),
  ],
);

// ---------------------------------------------------------------------------
// Appointments
// ---------------------------------------------------------------------------

export const appointments = pgTable(
  'appointments',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id, { onDelete: 'cascade' }),
    serviceId: uuid('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'restrict' }),
    status: text('status').notNull().default('confirmed'), // confirmed | cancelled
    customerName: text('customer_name').notNull(),
    customerEmail: text('customer_email').notNull(),
    // SHA-256 of the raw cancellation token shown to the customer.
    cancelTokenHash: text('cancel_token_hash').notNull().unique(),
    startAt: timestamp('start_at', { withTimezone: true }).notNull(),
    endAt: timestamp('end_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
  },
  (t) => [
    index('appointments_business_start_idx').on(t.businessId, t.startAt),
    index('appointments_service_idx').on(t.serviceId),
    check('appointments_status_ck', sql`${t.status} IN ('confirmed', 'cancelled')`),
    check('appointments_range_ck', sql`${t.endAt} > ${t.startAt}`),
    // NOTE: the no-overlap EXCLUDE constraint (btree_gist) lives in
    // migrations/001_init.sql — Drizzle does not support exclusion constraints.
  ],
);
