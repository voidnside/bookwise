import { describe, expect, it } from 'vitest';
import {
  addDaysToDateStr,
  clockToMinutes,
  localDateStr,
  minutesToClock,
  parseDateStr,
  wallToUtc,
  weekdayOfDateStr,
} from '../timezone';

describe('wallToUtc', () => {
  it('converts winter (EST) wall time to UTC', () => {
    // 2026-01-15 09:00 America/New_York = 14:00 UTC (EST = UTC-5)
    const ms = wallToUtc(2026, 1, 15, 9 * 60, 'America/New_York');
    expect(new Date(ms).toISOString()).toBe('2026-01-15T14:00:00.000Z');
  });

  it('converts summer (EDT) wall time to UTC', () => {
    // 2026-07-15 09:00 America/New_York = 13:00 UTC (EDT = UTC-4)
    const ms = wallToUtc(2026, 7, 15, 9 * 60, 'America/New_York');
    expect(new Date(ms).toISOString()).toBe('2026-07-15T13:00:00.000Z');
  });

  it('handles zones with fractional offsets', () => {
    // 2026-01-15 09:00 Asia/Kolkata = 03:30 UTC (UTC+5:30)
    const ms = wallToUtc(2026, 1, 15, 9 * 60, 'Asia/Kolkata');
    expect(new Date(ms).toISOString()).toBe('2026-01-15T03:30:00.000Z');
  });

  it('handles zones with 45-minute offsets', () => {
    // 2026-01-15 09:00 Asia/Kathmandu = 03:15 UTC (UTC+5:45)
    const ms = wallToUtc(2026, 1, 15, 9 * 60, 'Asia/Kathmandu');
    expect(new Date(ms).toISOString()).toBe('2026-01-15T03:15:00.000Z');
  });

  it('handles southern-hemisphere DST (Sydney, Jan = AEDT UTC+11)', () => {
    const ms = wallToUtc(2026, 1, 15, 9 * 60, 'Australia/Sydney');
    expect(new Date(ms).toISOString()).toBe('2026-01-14T22:00:00.000Z');
  });

  it('resolves the spring-forward gap without throwing', () => {
    // US 2026-03-08: 02:00-03:00 does not exist in America/New_York.
    const ms = wallToUtc(2026, 3, 8, 2 * 60 + 30, 'America/New_York');
    expect(Number.isFinite(ms)).toBe(true);
    // Result should be near the transition (06:30-07:30 UTC).
    expect(ms).toBeGreaterThanOrEqual(Date.parse('2026-03-08T06:00:00Z'));
    expect(ms).toBeLessThanOrEqual(Date.parse('2026-03-08T08:00:00Z'));
  });

  it('resolves the fall-back ambiguous hour deterministically', () => {
    // US 2026-11-01: 01:00-02:00 occurs twice (EDT then EST).
    const a = wallToUtc(2026, 11, 1, 90, 'America/New_York');
    const b = wallToUtc(2026, 11, 1, 90, 'America/New_York');
    expect(a).toBe(b); // deterministic
    // Either 05:30 UTC (EDT) or 06:30 UTC (EST).
    expect([Date.parse('2026-11-01T05:30:00Z'), Date.parse('2026-11-01T06:30:00Z')]).toContain(a);
  });
});

describe('localDateStr', () => {
  it('reports the local calendar date, not the UTC one', () => {
    // 2026-01-15T02:00Z = 2026-01-14 21:00 in New York.
    const ms = Date.parse('2026-01-15T02:00:00Z');
    expect(localDateStr(ms, 'America/New_York')).toBe('2026-01-14');
    expect(localDateStr(ms, 'UTC')).toBe('2026-01-15');
  });

  it('rolls the date forward east of the date line', () => {
    // 2026-01-15T20:00Z = 2026-01-16 05:00 in Tokyo.
    const ms = Date.parse('2026-01-15T20:00:00Z');
    expect(localDateStr(ms, 'Asia/Tokyo')).toBe('2026-01-16');
  });
});

describe('calendar helpers', () => {
  it('parses and validates date strings', () => {
    expect(parseDateStr('2026-02-30')).not.toBeNull(); // structural check only
    expect(parseDateStr('2026-13-01')).toBeNull(); // month out of range
    expect(parseDateStr('not-a-date')).toBeNull();
    expect(parseDateStr('2026-1-5')).toBeNull();
  });

  it('computes weekday of a date string', () => {
    expect(weekdayOfDateStr('2026-11-30')).toBe(1); // Monday
    expect(weekdayOfDateStr('2026-12-06')).toBe(0); // Sunday
    expect(weekdayOfDateStr('2026-12-05')).toBe(6); // Saturday
  });

  it('adds days across month and year boundaries', () => {
    expect(addDaysToDateStr('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToDateStr('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDaysToDateStr('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('round-trips minutes <-> clock', () => {
    expect(minutesToClock(540)).toBe('09:00');
    expect(minutesToClock(1140)).toBe('19:00');
    expect(minutesToClock(1440)).toBe('24:00');
    expect(clockToMinutes('09:00')).toBe(540);
    expect(clockToMinutes('19:30')).toBe(1170);
    expect(clockToMinutes('24:00')).toBe(1440);
    expect(clockToMinutes('bogus')).toBeNull();
    expect(clockToMinutes('25:00')).toBeNull();
  });
});
