// Timezone utilities built on the Intl API — no external dependencies.
//
// Conventions:
//   - "wall time" = clock reading in a specific IANA timezone (e.g. 09:30 America/New_York)
//   - "instant"   = epoch milliseconds (UTC)
//   - minutes     = minutes from local midnight (0..1440)

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatterCache.set(timeZone, f);
  }
  return f;
}

interface WallParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number;
  second: number;
}

function wallParts(date: Date, timeZone: string): WallParts {
  const parts = formatter(timeZone).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    // Some environments report midnight as hour "24".
    hour: get('hour') % 24,
    minute: get('minute'),
    second: get('second'),
  };
}

/**
 * Offset in ms such that wallTime = instant + offset at the given instant.
 * Positive east of UTC (e.g. +5.5h for Asia/Kolkata).
 */
function offsetMs(instant: number, timeZone: string): number {
  const p = wallParts(new Date(instant), timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  // Compare against the instant truncated to whole seconds (parts have second precision).
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/**
 * Convert a wall-clock time in `timeZone` to a UTC instant (epoch ms).
 *
 * Two-pass offset resolution handles DST transitions. For wall times that do
 * not exist (spring-forward gap) the result lands adjacent to the gap; callers
 * that generate slots should deduplicate instants.
 */
export function wallToUtc(
  year: number,
  month: number,
  day: number,
  minutesOfDay: number,
  timeZone: string,
): number {
  // Build the wall time as if it were UTC, then shift by the zone offset.
  const wallMs = Date.UTC(year, month - 1, day) + minutesOfDay * 60_000;
  const first = wallMs - offsetMs(wallMs, timeZone);
  const second = wallMs - offsetMs(first, timeZone);
  return second;
}

/** `YYYY-MM-DD` for the given instant as seen in `timeZone`. */
export function localDateStr(instant: number, timeZone: string): string {
  const p = wallParts(new Date(instant), timeZone);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Minutes from local midnight for the given instant in `timeZone`. */
export function localMinutes(instant: number, timeZone: string): number {
  const p = wallParts(new Date(instant), timeZone);
  return p.hour * 60 + p.minute;
}

/** Day of week for a `YYYY-MM-DD` calendar date. 0 = Sunday .. 6 = Saturday. */
export function weekdayOfDateStr(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Add whole days to a `YYYY-MM-DD` string (calendar arithmetic, no timezone). */
export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Parse `YYYY-MM-DD` into numeric parts. Returns null when malformed. */
export function parseDateStr(dateStr: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

/** Minutes from midnight -> "HH:MM" (handles 1440 -> "24:00"). */
export function minutesToClock(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** "HH:MM" -> minutes from midnight. Returns null when malformed. */
export function clockToMinutes(clock: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(clock.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 24 || m > 59 || (h === 24 && m !== 0)) return null;
  return h * 60 + m;
}
