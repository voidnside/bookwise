// Seed demo businesses, services, hours, and appointments.
// Run: pnpm seed  (uses DATABASE_URL from .env.local)

import { createHash, randomBytes, scrypt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';

// Minimal .env.local loader (no dotenv dependency).
function loadEnv() {
  try {
    const here = dirname(fileURLToPath(import.meta.url));
    const env = readFileSync(join(here, '..', '.env.local'), 'utf8');
    for (const line of env.split('\n')) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
    }
  } catch {
    // fall through to process.env
  }
}
loadEnv();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}

const pool = new Pool({ connectionString: DATABASE_URL });

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = randomBytes(16).toString('hex');
    scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, buf) => {
      if (err) return reject(err);
      resolve(`scrypt$16384$8$1$${salt}$${buf.toString('hex')}`);
    });
  });
}

const sha256 = (s) => createHash('sha256').update(s).digest('hex');

/** Next occurrence of weekday (0=Sun) at local minutes, skipping past times. */
function nextOccurrence(timezone, weekday, minutes, leadHours = 2) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const now = new Date();
  const cutoff = new Date(now.getTime() + leadHours * 3600 * 1000);

  for (let i = 0; i < 60; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    const [y, m, day] = fmt.format(d).split('-').map(Number);
    const jsDay = new Date(Date.UTC(y, m - 1, day)).getUTCDay();
    if (jsDay !== weekday) continue;

    // Wall time -> instant (two-pass offset, mirrors src/lib/timezone.ts).
    const wallMs = Date.UTC(y, m - 1, day) + minutes * 60000;
    const offsetAt = (t) => {
      const p = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        hour12: false,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).formatToParts(new Date(t));
      const g = (type) => Number(p.find((x) => x.type === type).value);
      return (
        Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second')) -
        Math.floor(t / 1000) * 1000
      );
    };
    let instant = wallMs - offsetAt(wallMs);
    instant = wallMs - offsetAt(instant);
    if (instant >= cutoff.getTime()) return new Date(instant);
  }
  return null;
}

async function main() {
  const client = await pool.connect();
  try {
    // Idempotent-ish: only seed when empty.
    const { rows } = await client.query('select count(*)::int as n from users');
    if (rows[0].n > 0) {
      console.log('Database already has users — skipping seed.');
      return;
    }

    const passwordHash = await hashPassword('bookwise123');

    // --- Owners -----------------------------------------------------------
    const owner1 = (
      await client.query(
        `insert into users (email, password_hash, name) values ($1, $2, $3) returning id`,
        ['sam@sharpcuts.dev', passwordHash, 'Sam Carter'],
      )
    ).rows[0];
    const owner2 = (
      await client.query(
        `insert into users (email, password_hash, name) values ($1, $2, $3) returning id`,
        ['elena@learnright.dev', passwordHash, 'Elena Ruiz'],
      )
    ).rows[0];

    // --- Businesses -------------------------------------------------------
    const biz1 = (
      await client.query(
        `insert into businesses (owner_id, name, slug, timezone, booking_interval_minutes, lead_time_minutes, horizon_days)
         values ($1, $2, $3, $4, 15, 60, 30) returning id`,
        [owner1.id, 'Sharp Cuts Barbers', 'sharp-cuts', 'America/New_York'],
      )
    ).rows[0];
    const biz2 = (
      await client.query(
        `insert into businesses (owner_id, name, slug, timezone, booking_interval_minutes, lead_time_minutes, horizon_days)
         values ($1, $2, $3, $4, 30, 120, 45) returning id`,
        [owner2.id, 'LearnRight Tutoring', 'learnright', 'America/Chicago'],
      )
    ).rows[0];

    // --- Services ---------------------------------------------------------
    const svc = async (businessId, name, description, duration, price) =>
      (
        await client.query(
          `insert into services (business_id, name, description, duration_minutes, price_cents)
           values ($1, $2, $3, $4, $5) returning id, name, duration_minutes`,
          [businessId, name, description, duration, price],
        )
      ).rows[0];

    const haircut = await svc(biz1.id, "Men's haircut", 'Classic cut, wash, and style', 30, 3500);
    await svc(biz1.id, 'Beard trim', 'Line-up and shape with hot towel', 15, 2000);
    const combo = await svc(biz1.id, 'Haircut + beard', 'Full service combo', 45, 5000);
    await svc(biz1.id, 'Kids cut', 'For children 12 and under', 20, 2500);

    const math = await svc(biz2.id, 'Math tutoring', 'Algebra through calculus, 1-on-1', 60, 6000);
    await svc(biz2.id, 'SAT prep session', 'Focused test strategy and practice', 90, 9500);
    await svc(biz2.id, 'Homework help', 'Drop-in support for any subject', 45, 4500);

    // --- Weekly hours -----------------------------------------------------
    // Sharp Cuts: Mon-Fri 9-19, Sat 9-17, Sun closed.
    for (const [wd, open, close] of [
      [1, 540, 1140],
      [2, 540, 1140],
      [3, 540, 1140],
      [4, 540, 1140],
      [5, 540, 1140],
      [6, 540, 1020],
    ]) {
      await client.query(
        `insert into working_hours (business_id, weekday, open_minutes, close_minutes) values ($1, $2, $3, $4)`,
        [biz1.id, wd, open, close],
      );
    }
    // LearnRight: Mon-Thu 15-20, Sat 10-14.
    for (const [wd, open, close] of [
      [1, 900, 1200],
      [2, 900, 1200],
      [3, 900, 1200],
      [4, 900, 1200],
      [6, 600, 840],
    ]) {
      await client.query(
        `insert into working_hours (business_id, weekday, open_minutes, close_minutes) values ($1, $2, $3, $4)`,
        [biz2.id, wd, open, close],
      );
    }

    // --- A closure example (next Friday afternoon for Sharp Cuts) ----------
    const friday = nextOccurrence('America/New_York', 5, 12 * 60, 24 * 7);
    if (friday) {
      const ymd = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/New_York',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(friday);
      await client.query(
        `insert into schedule_exceptions (business_id, date, start_minutes, end_minutes)
         values ($1, $2, 720, 1140)`,
        [biz1.id, ymd],
      );
    }

    // --- Appointments -----------------------------------------------------
    const book = async (businessId, service, weekday, minutes, name, email) => {
      const start = nextOccurrence(
        businessId === biz1.id ? 'America/New_York' : 'America/Chicago',
        weekday,
        minutes,
        2,
      );
      if (!start) return;
      const end = new Date(start.getTime() + service.duration_minutes * 60000);
      const token = randomBytes(32).toString('base64url');
      await client.query(
        `insert into appointments (business_id, service_id, customer_name, customer_email, cancel_token_hash, start_at, end_at)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        [businessId, service.id, name, email, sha256(token), start, end],
      );
      console.log(`  booked ${name} — ${service.name} @ ${start.toISOString()} (token kept quiet)`);
    };

    console.log('Seeding appointments…');
    await book(biz1.id, haircut, 1, 9 * 60 + 30, 'Marcus Lee', 'marcus@example.com');
    await book(biz1.id, haircut, 2, 11 * 60, 'Dana White', 'dana@example.com');
    await book(biz1.id, combo, 3, 14 * 60 + 15, 'Omar Haddad', 'omar@example.com');
    await book(biz2.id, math, 1, 16 * 60, 'Priya Patel', 'priya@example.com');
    await book(biz2.id, math, 3, 17 * 60 + 30, 'Jake Morrison', 'jake@example.com');

    console.log('\nSeed complete.');
    console.log('  Owner logins:');
    console.log('    sam@sharpcuts.dev    / bookwise123  (Sharp Cuts Barbers)');
    console.log('    elena@learnright.dev / bookwise123  (LearnRight Tutoring)');
    console.log('  Public pages: /b/sharp-cuts  ·  /b/learnright');
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
