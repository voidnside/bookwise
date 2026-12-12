import { describe, expect, it } from 'vitest';
import {
  type BusinessSchedule,
  getAvailableStarts,
  getBookableDates,
  isSlotAvailable,
  overlaps,
} from '../availability';

// A fixed "now": Monday 2026-11-30 08:00 UTC = 03:00 America/New_York.
const NOW = Date.parse('2026-11-30T08:00:00Z');

function baseSchedule(overrides: Partial<BusinessSchedule> = {}): BusinessSchedule {
  return {
    timezone: 'America/New_York',
    intervalMinutes: 15,
    leadTimeMinutes: 60,
    horizonDays: 30,
    workingHours: [
      // Mon-Fri 09:00-17:00
      { weekday: 1, openMinutes: 540, closeMinutes: 1020 },
      { weekday: 2, openMinutes: 540, closeMinutes: 1020 },
      { weekday: 3, openMinutes: 540, closeMinutes: 1020 },
      { weekday: 4, openMinutes: 540, closeMinutes: 1020 },
      { weekday: 5, openMinutes: 540, closeMinutes: 1020 },
    ],
    exceptions: [],
    busy: [],
    ...overrides,
  };
}

/** Render epoch ms as local wall-clock "HH:MM" in the schedule timezone. */
function hhmm(ms: number, timezone = 'America/New_York'): string {
  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: timezone,
  }).format(new Date(ms));
}

describe('overlaps (half-open intervals)', () => {
  it('treats touching intervals as non-overlapping', () => {
    // [10:00, 11:00) and [11:00, 12:00) — back-to-back is allowed.
    expect(overlaps(10, 11, 11, 12)).toBe(false);
  });

  it('detects real overlaps', () => {
    expect(overlaps(10, 12, 11, 13)).toBe(true);
    expect(overlaps(11, 13, 10, 12)).toBe(true);
    expect(overlaps(10, 12, 10, 12)).toBe(true); // identical
    expect(overlaps(10, 12, 11, 11.5)).toBe(true); // contained
  });
});

describe('getAvailableStarts — basic generation', () => {
  it('generates slots on the interval within working hours', () => {
    const schedule = baseSchedule();
    // Tuesday 2026-12-01, 30-min service, open 09:00-17:00.
    const starts = getAvailableStarts(schedule, '2026-12-01', 30, NOW);
    expect(starts.length).toBeGreaterThan(0);
    expect(hhmm(starts[0])).toBe('09:00');
    // Last start must leave room for the service before 17:00.
    expect(hhmm(starts[starts.length - 1])).toBe('16:30');
    // All starts align to the 15-minute grid.
    for (const s of starts) {
      const minutes = new Date(s).getUTCMinutes();
      expect([0, 15, 30, 45]).toContain(minutes % 60);
    }
  });

  it('respects the interval setting (30 min)', () => {
    const schedule = baseSchedule({ intervalMinutes: 30 });
    const starts = getAvailableStarts(schedule, '2026-12-01', 30, NOW);
    expect(hhmm(starts[0])).toBe('09:00');
    expect(hhmm(starts[1])).toBe('09:30');
    expect(starts.length).toBe(16); // 09:00..16:30 inclusive
  });

  it('returns nothing on closed days (Sunday)', () => {
    const schedule = baseSchedule();
    expect(getAvailableStarts(schedule, '2026-12-06', 30, NOW)).toEqual([]);
  });

  it('returns nothing when the service cannot fit before close', () => {
    const schedule = baseSchedule();
    // 480-min service: 09:00 + 8h = 17:00 fits exactly? open+480 = close -> ok.
    const fits = getAvailableStarts(schedule, '2026-12-01', 480, NOW);
    expect(fits.length).toBe(1);
    expect(hhmm(fits[0])).toBe('09:00');
    // 485 min cannot fit at all.
    expect(getAvailableStarts(schedule, '2026-12-01', 485, NOW)).toEqual([]);
  });
});

describe('getAvailableStarts — booking window', () => {
  it('applies the lead time (slots before now+lead are excluded)', () => {
    // NOW = Monday 03:00 local; lead 60 min → first slot at/after 04:00 local,
    // but the day opens at 09:00, so lead time alone does not bind here.
    // Use a same-day afternoon "now" to prove it binds.
    const afternoon = Date.parse('2026-11-30T14:30:00Z'); // 09:30 local Monday
    const schedule = baseSchedule({ leadTimeMinutes: 60 });
    const starts = getAvailableStarts(schedule, '2026-11-30', 30, afternoon);
    // now+lead = 10:30 local → first slot 10:30, not 09:00 or 09:30.
    expect(hhmm(starts[0])).toBe('10:30');
  });

  it('returns nothing for dates before today', () => {
    const schedule = baseSchedule();
    expect(getAvailableStarts(schedule, '2026-11-29', 30, NOW)).toEqual([]);
  });

  it('returns nothing beyond the horizon', () => {
    const schedule = baseSchedule({ horizonDays: 30 });
    // NOW is 2026-11-30 local → horizon ends 2026-12-30.
    expect(getAvailableStarts(schedule, '2026-12-30', 30, NOW).length).toBeGreaterThan(0);
    expect(getAvailableStarts(schedule, '2026-12-31', 30, NOW)).toEqual([]);
  });

  it('horizon boundary: exactly horizonDays ahead is still bookable', () => {
    const schedule = baseSchedule({ horizonDays: 7 });
    expect(getAvailableStarts(schedule, '2026-12-07', 30, NOW).length).toBeGreaterThan(0);
    expect(getAvailableStarts(schedule, '2026-12-08', 30, NOW)).toEqual([]);
  });
});

describe('getAvailableStarts — busy appointments', () => {
  it('removes slots that overlap a confirmed appointment', () => {
    // Tuesday 10:00-11:00 local = 15:00-16:00 UTC (EST).
    const busy = [
      {
        start: Date.parse('2026-12-01T15:00:00Z'),
        end: Date.parse('2026-12-01T16:00:00Z'),
      },
    ];
    const schedule = baseSchedule({ busy });
    const starts = getAvailableStarts(schedule, '2026-12-01', 30, NOW);
    const labels = starts.map((s) => hhmm(s));
    expect(labels).not.toContain('10:00');
    expect(labels).not.toContain('10:30');
    expect(labels).toContain('09:30'); // ends exactly 10:00 — back-to-back OK
    expect(labels).toContain('11:00'); // starts exactly 11:00 — OK
  });

  it('allows back-to-back bookings on both sides of an appointment', () => {
    const busy = [
      {
        start: Date.parse('2026-12-01T15:00:00Z'),
        end: Date.parse('2026-12-01T15:30:00Z'),
      },
    ];
    const schedule = baseSchedule({ busy });
    const labels = getAvailableStarts(schedule, '2026-12-01', 30, NOW).map((s) => hhmm(s));
    expect(labels).toContain('09:30'); // ends exactly when busy starts
    expect(labels).toContain('10:30'); // starts exactly when busy ends
    expect(labels).toContain('09:15'); // ends 09:45, well before busy
    expect(labels).not.toContain('09:45'); // 09:45+30 = 10:15 → overlaps busy
    expect(labels).not.toContain('10:00'); // identical to the busy block
  });

  it('blocks a slot partially covered by a long busy block', () => {
    // Busy 10:00-10:45 local; 30-min service starting 09:45 (ends 10:15) overlaps.
    const busy = [
      {
        start: Date.parse('2026-12-01T15:00:00Z'),
        end: Date.parse('2026-12-01T15:45:00Z'),
      },
    ];
    const schedule = baseSchedule({ busy });
    const labels = getAvailableStarts(schedule, '2026-12-01', 30, NOW).map((s) => hhmm(s));
    expect(labels).not.toContain('09:45');
    expect(labels).toContain('09:30'); // ends 10:00 exactly — OK
    expect(labels).toContain('11:00'); // starts 10:45 exactly — OK
  });

  it('keeps slots from a different day untouched', () => {
    const busy = [
      {
        start: Date.parse('2026-12-01T15:00:00Z'),
        end: Date.parse('2026-12-01T16:00:00Z'),
      },
    ];
    const schedule = baseSchedule({ busy });
    const labels = getAvailableStarts(schedule, '2026-12-02', 30, NOW).map((s) => hhmm(s));
    expect(labels).toContain('10:00');
  });
});

describe('getAvailableStarts — schedule exceptions', () => {
  it('removes the whole day for a full-day exception', () => {
    const schedule = baseSchedule({
      exceptions: [{ date: '2026-12-02', startMinutes: null, endMinutes: null }],
    });
    expect(getAvailableStarts(schedule, '2026-12-02', 30, NOW)).toEqual([]);
    // Neighbouring day unaffected.
    expect(getAvailableStarts(schedule, '2026-12-03', 30, NOW).length).toBeGreaterThan(0);
  });

  it('removes only the blocked window for a partial exception', () => {
    const schedule = baseSchedule({
      exceptions: [{ date: '2026-12-02', startMinutes: 600, endMinutes: 720 }], // 10:00-12:00
    });
    const labels = getAvailableStarts(schedule, '2026-12-02', 30, NOW).map((s) => hhmm(s));
    expect(labels).not.toContain('10:00');
    expect(labels).not.toContain('11:30');
    expect(labels).toContain('09:30'); // ends 10:00 — OK
    expect(labels).toContain('12:00'); // starts at exception end — OK
    expect(labels).toContain('09:00');
  });

  it('blocks a slot that straddles the exception boundary', () => {
    const schedule = baseSchedule({
      exceptions: [{ date: '2026-12-02', startMinutes: 600, endMinutes: 720 }],
    });
    const labels = getAvailableStarts(schedule, '2026-12-02', 30, NOW).map((s) => hhmm(s));
    // 09:45 + 30 = 10:15 → overlaps 10:00-12:00.
    expect(labels).not.toContain('09:45');
    // 11:45 + 30 = 12:15 → overlaps.
    expect(labels).not.toContain('11:45');
  });

  it('exception on a closed day is a no-op', () => {
    const schedule = baseSchedule({
      exceptions: [{ date: '2026-12-06', startMinutes: null, endMinutes: null }], // Sunday
    });
    expect(getAvailableStarts(schedule, '2026-12-06', 30, NOW)).toEqual([]);
  });
});

describe('getAvailableStarts — DST transitions', () => {
  // US DST changes happen on Sundays, so open the whole day on an hourly grid
  // (baseSchedule's 15-min grid would obscure the real-hour counting).
  const sundayOpen: BusinessSchedule = {
    ...baseSchedule(),
    intervalMinutes: 60,
    workingHours: [{ weekday: 0, openMinutes: 0, closeMinutes: 1440 }],
  };

  it('produces a full day of slots on spring-forward day (Mar 8 2026, US)', () => {
    const now = Date.parse('2026-03-01T12:00:00Z');
    const starts = getAvailableStarts(sundayOpen, '2026-03-08', 60, now);
    // 24 wall-clock hours minus the missing hour = 23 real hours.
    expect(starts.length).toBe(23);
    expect(new Set(starts).size).toBe(starts.length);
    expect(hhmm(starts[0])).toBe('00:00');
  });

  it('produces slots across fall-back day (Nov 1 2026, US)', () => {
    const now = Date.parse('2026-10-25T12:00:00Z');
    const starts = getAvailableStarts(sundayOpen, '2026-11-01', 60, now);
    // The repeated hour gives 25 real hours.
    expect(starts.length).toBe(25);
    expect(new Set(starts).size).toBe(starts.length);
    expect(hhmm(starts[0])).toBe('00:00');
  });

  it('keeps normal business hours intact across a spring-forward Sunday', () => {
    // Mon-Fri hours; Monday Mar 9 2026 is unaffected, but check the boundary
    // day itself with weekday hours added for Sunday afternoon.
    const schedule = baseSchedule({
      workingHours: [
        ...baseSchedule().workingHours,
        { weekday: 0, openMinutes: 540, closeMinutes: 1020 }, // Sun 09:00-17:00
      ],
    });
    const now = Date.parse('2026-03-01T12:00:00Z');
    const starts = getAvailableStarts(schedule, '2026-03-08', 30, now);
    // 09:00-17:00 local exists as 8 wall-clock hours but the day only has 23
    // real hours total — business hours fall entirely after the 02:00 jump,
    // so they remain a normal 8-hour span.
    expect(starts.length).toBe(31); // 09:00..16:30 on the 15-min grid
    expect(hhmm(starts[0])).toBe('09:00');
    expect(hhmm(starts[starts.length - 1])).toBe('16:30');
    expect(new Set(starts).size).toBe(starts.length);
  });
});

describe('getBookableDates', () => {
  it('lists only dates with at least one slot', () => {
    const schedule = baseSchedule({ horizonDays: 10 });
    const dates = getBookableDates(schedule, 30, NOW);
    expect(dates.length).toBeGreaterThan(0);
    expect(dates[0]).toBe('2026-11-30'); // today (local)
    // Within 10 days: Sundays (Dec 6) excluded (closed).
    expect(dates).not.toContain('2026-12-06');
    expect(dates).toContain('2026-12-01');
  });

  it('excludes dates where exceptions kill all availability', () => {
    const schedule = baseSchedule({
      horizonDays: 10,
      exceptions: [{ date: '2026-12-02', startMinutes: null, endMinutes: null }],
    });
    const dates = getBookableDates(schedule, 30, NOW);
    expect(dates).not.toContain('2026-12-02');
  });
});

describe('isSlotAvailable', () => {
  it('accepts a generated slot', () => {
    const schedule = baseSchedule();
    const starts = getAvailableStarts(schedule, '2026-12-01', 30, NOW);
    expect(isSlotAvailable(schedule, '2026-12-01', 30, starts[0], NOW)).toBe(true);
  });

  it('rejects a slot that was taken between page load and submit', () => {
    const schedule = baseSchedule();
    const starts = getAvailableStarts(schedule, '2026-12-01', 30, NOW);
    const victim = starts[5];
    const raced = baseSchedule({
      busy: [...schedule.busy, { start: victim, end: victim + 30 * 60000 }],
    });
    expect(isSlotAvailable(raced, '2026-12-01', 30, victim, NOW)).toBe(false);
  });

  it('rejects off-grid and off-hours times', () => {
    const schedule = baseSchedule();
    // 09:07 local is off-grid.
    const offGrid = Date.parse('2026-12-01T14:07:00Z');
    expect(isSlotAvailable(schedule, '2026-12-01', 30, offGrid, NOW)).toBe(false);
    // 07:00 local is before opening.
    const beforeOpen = Date.parse('2026-12-01T12:00:00Z');
    expect(isSlotAvailable(schedule, '2026-12-01', 30, beforeOpen, NOW)).toBe(false);
  });
});
