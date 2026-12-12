/** Shared types and formatters for the calendar views (pure, client-safe). */

export interface CalendarAppointment {
  id: string;
  serviceId: string;
  startMs: number;
  endMs: number;
  status: 'confirmed' | 'cancelled';
  customerName: string;
  customerEmail: string;
  serviceName: string;
  durationMinutes: number;
  priceCents: number | null;
  cancelledAtMs: number | null;
}

/** Pixels per hour in the week/day time grids. */
export const HOUR_PX = 56;

interface Formatters {
  dayKey: Intl.DateTimeFormat;
  time: Intl.DateTimeFormat;
  hour: Intl.DateTimeFormat;
  wallTime: Intl.DateTimeFormat;
}

const cache = new Map<string, Formatters>();

function formatters(timezone: string): Formatters {
  let f = cache.get(timezone);
  if (!f) {
    f = {
      dayKey: new Intl.DateTimeFormat('en-CA', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: timezone,
      }),
      time: new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: timezone,
      }),
      hour: new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        hour12: true,
        timeZone: timezone,
      }),
      wallTime: new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
        timeZone: timezone,
      }),
    };
    cache.set(timezone, f);
  }
  return f;
}

/** The local calendar date (YYYY-MM-DD) of an instant, in the business tz. */
export function localDayKey(ms: number, timezone: string): string {
  return formatters(timezone).dayKey.format(new Date(ms));
}

/** Wall-clock time label (e.g. "9:30 AM") for an instant, in the business tz. */
export function formatTime(ms: number, timezone: string): string {
  return formatters(timezone).time.format(new Date(ms));
}

/** Minutes since local midnight for an instant, in the business tz. */
export function minutesOfDay(ms: number, timezone: string): number {
  const [h, m] = formatters(timezone).wallTime.format(new Date(ms)).split(':').map(Number);
  return h * 60 + m;
}

/** Hour gutter label, e.g. 0 → "12 AM", 13 → "1 PM". */
export function hourLabel(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour < 12) return `${hour} AM`;
  if (hour === 12) return '12 PM';
  return `${hour - 12} PM`;
}

export function formatPrice(cents: number | null): string {
  if (cents === null) return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
}
