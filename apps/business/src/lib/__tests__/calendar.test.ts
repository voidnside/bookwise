import { describe, expect, it } from 'vitest';
import {
  addDays,
  buildHref,
  convertView,
  currentView,
  formatDayKey,
  isValidDayKey,
  matchesView,
  parseCalendarView,
  periodLabel,
  presentViewParams,
  shiftView,
  viewTitle,
  weekStart,
} from '@/lib/calendar';

describe('parseCalendarView', () => {
  it('parses each single param', () => {
    expect(parseCalendarView({ month: '2026-12' })).toEqual({ type: 'month', month: '2026-12' });
    expect(parseCalendarView({ week: '2026-12-07' })).toEqual({
      type: 'week',
      anchor: '2026-12-07',
    });
    expect(parseCalendarView({ day: '2026-12-07' })).toEqual({ type: 'day', date: '2026-12-07' });
    expect(parseCalendarView({ year: '2026' })).toEqual({ type: 'year', year: '2026' });
  });

  it('returns null when nothing is present', () => {
    expect(parseCalendarView({})).toBeNull();
  });

  it('rejects invalid values', () => {
    expect(parseCalendarView({ month: '2026-13' })).toBeNull();
    expect(parseCalendarView({ month: 'december' })).toBeNull();
    expect(parseCalendarView({ day: '2026-02-31' })).toBeNull(); // not a real date
    expect(parseCalendarView({ week: 'not-a-date' })).toBeNull();
    expect(parseCalendarView({ year: '26' })).toBeNull();
    expect(parseCalendarView({ day: '2026-12-07T00:00:00Z' })).toBeNull();
  });

  it('prefers the most specific param when several are present', () => {
    expect(parseCalendarView({ month: '2026-12', year: '2026' })).toEqual({
      type: 'month',
      month: '2026-12',
    });
    expect(parseCalendarView({ day: '2026-12-07', week: '2026-12-07', month: '2026-12' })).toEqual({
      type: 'day',
      date: '2026-12-07',
    });
    expect(parseCalendarView({ week: '2026-12-07', year: '2026' })).toEqual({
      type: 'week',
      anchor: '2026-12-07',
    });
  });

  it('falls through to the next valid param when the most specific is invalid', () => {
    expect(parseCalendarView({ day: 'bogus', month: '2026-12' })).toEqual({
      type: 'month',
      month: '2026-12',
    });
  });
});

describe('presentViewParams', () => {
  it('lists present non-empty params in precedence order', () => {
    expect(presentViewParams({})).toEqual([]);
    expect(presentViewParams({ month: '' })).toEqual([]);
    expect(presentViewParams({ year: '2026', month: '2026-12' })).toEqual(['month', 'year']);
    expect(presentViewParams({ day: '2026-12-07', week: '2026-12-07' })).toEqual(['day', 'week']);
  });
});

describe('buildHref', () => {
  it('emits exactly one param per view', () => {
    expect(buildHref({ type: 'month', month: '2026-12' })).toBe('/calendar?month=2026-12');
    expect(buildHref({ type: 'week', anchor: '2026-12-07' })).toBe('/calendar?week=2026-12-07');
    expect(buildHref({ type: 'day', date: '2026-12-07' })).toBe('/calendar?day=2026-12-07');
    expect(buildHref({ type: 'year', year: '2026' })).toBe('/calendar?year=2026');
  });

  it('round-trips through parseCalendarView', () => {
    const views = [
      { type: 'month', month: '2026-12' },
      { type: 'week', anchor: '2026-12-07' },
      { type: 'day', date: '2026-12-07' },
      { type: 'year', year: '2026' },
    ] as const;
    for (const v of views) {
      const href = buildHref(v);
      const params = Object.fromEntries(
        href
          .split('?')[1]
          .split('&')
          .map((kv) => kv.split('=')),
      );
      expect(parseCalendarView(params)).toEqual(v);
    }
  });
});

describe('date arithmetic', () => {
  it('addDays crosses month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29'); // leap year
  });

  it('weekStart is Sunday-first', () => {
    expect(weekStart('2026-12-07')).toBe('2026-12-06'); // Monday → previous Sunday
    expect(weekStart('2026-12-06')).toBe('2026-12-06'); // Sunday → itself
    expect(weekStart('2026-12-12')).toBe('2026-12-06'); // Saturday → same Sunday
    expect(weekStart('2026-01-01')).toBe('2025-12-28'); // cross-year
  });

  it('isValidDayKey rejects impossible dates', () => {
    expect(isValidDayKey('2026-02-29')).toBe(false);
    expect(isValidDayKey('2028-02-29')).toBe(true);
    expect(isValidDayKey('2026-04-31')).toBe(false);
    expect(isValidDayKey('2026-12-07')).toBe(true);
  });
});

describe('shiftView', () => {
  it('steps months across year boundaries', () => {
    expect(shiftView({ type: 'month', month: '2026-12' }, 1)).toEqual({
      type: 'month',
      month: '2027-01',
    });
    expect(shiftView({ type: 'month', month: '2026-01' }, -1)).toEqual({
      type: 'month',
      month: '2025-12',
    });
  });

  it('steps weeks, days, and years', () => {
    expect(shiftView({ type: 'week', anchor: '2026-12-07' }, 1)).toEqual({
      type: 'week',
      anchor: '2026-12-14',
    });
    expect(shiftView({ type: 'day', date: '2026-12-31' }, 1)).toEqual({
      type: 'day',
      date: '2027-01-01',
    });
    expect(shiftView({ type: 'year', year: '2026' }, -1)).toEqual({
      type: 'year',
      year: '2025',
    });
  });

  it('shift is invertible', () => {
    const v = { type: 'week', anchor: '2026-03-01' } as const;
    expect(shiftView(shiftView(v, 1), -1)).toEqual(v);
  });
});

describe('matchesView', () => {
  const day = '2026-12-07';

  it('matches month by prefix', () => {
    expect(matchesView({ type: 'month', month: '2026-12' }, day)).toBe(true);
    expect(matchesView({ type: 'month', month: '2026-11' }, day)).toBe(false);
  });

  it('matches day exactly', () => {
    expect(matchesView({ type: 'day', date: '2026-12-07' }, day)).toBe(true);
    expect(matchesView({ type: 'day', date: '2026-12-08' }, day)).toBe(false);
  });

  it('matches the Sunday-first week of the anchor', () => {
    const view = { type: 'week', anchor: '2026-12-09' } as const; // Wednesday
    expect(matchesView(view, '2026-12-06')).toBe(true); // Sunday
    expect(matchesView(view, '2026-12-12')).toBe(true); // Saturday
    expect(matchesView(view, '2026-12-13')).toBe(false); // next Sunday
    expect(matchesView(view, '2026-12-05')).toBe(false);
  });

  it('matches year by prefix', () => {
    expect(matchesView({ type: 'year', year: '2026' }, '2026-12-31')).toBe(true);
    expect(matchesView({ type: 'year', year: '2026' }, '2027-01-01')).toBe(false);
  });
});

describe('convertView', () => {
  const today = '2026-12-05';

  it('keeps the focus date when switching between specific views', () => {
    const day = { type: 'day', date: '2026-12-07' } as const;
    expect(convertView(day, 'week', today)).toEqual({ type: 'week', anchor: '2026-12-07' });
    expect(convertView(day, 'month', today)).toEqual({ type: 'month', month: '2026-12' });
    expect(convertView(day, 'year', today)).toEqual({ type: 'year', year: '2026' });
  });

  it('lands on the 15th when leaving a non-current month', () => {
    expect(convertView({ type: 'month', month: '2026-03' }, 'day', '2026-12-05')).toEqual({
      type: 'day',
      date: '2026-03-15',
    });
    expect(convertView({ type: 'year', year: '2019' }, 'day', '2026-12-05')).toEqual({
      type: 'day',
      date: '2019-06-15',
    });
  });

  it('uses today when today is inside the viewed period', () => {
    expect(convertView({ type: 'month', month: '2026-12' }, 'day', '2026-12-05')).toEqual({
      type: 'day',
      date: '2026-12-05',
    });
  });
});

describe('currentView', () => {
  it('derives each view type from today', () => {
    const today = '2026-12-05'; // Saturday
    expect(currentView('month', today)).toEqual({ type: 'month', month: '2026-12' });
    expect(currentView('day', today)).toEqual({ type: 'day', date: today });
    expect(currentView('week', today)).toEqual({
      type: 'week',
      anchor: '2026-11-29', // Sunday of that week
    });
    expect(currentView('year', today)).toEqual({ type: 'year', year: '2026' });
  });
});

describe('titles', () => {
  it('formats month, day, week, and year titles', () => {
    expect(viewTitle({ type: 'month', month: '2026-12' })).toBe('December 2026');
    expect(viewTitle({ type: 'day', date: '2026-12-07' })).toBe('Monday, December 7, 2026');
    expect(viewTitle({ type: 'year', year: '2026' })).toBe('2026');
    // same month
    expect(viewTitle({ type: 'week', anchor: '2026-12-09' })).toBe('Dec 6 – 12, 2026');
    // spans months, same year
    expect(viewTitle({ type: 'week', anchor: '2026-04-01' })).toBe('Mar 29 – Apr 4, 2026');
    // spans years
    expect(viewTitle({ type: 'week', anchor: '2026-12-31' })).toBe('Dec 27, 2026 – Jan 2, 2027');
  });

  it('formats day keys without timezone drift', () => {
    expect(formatDayKey('2026-12-07')).toBe('Monday, December 7, 2026');
    expect(formatDayKey('2027-01-01')).toBe('Friday, January 1, 2027');
  });

  it('labels the appointments pane per period', () => {
    expect(periodLabel({ type: 'month', month: '2026-12' })).toBe('December 2026');
    expect(periodLabel({ type: 'day', date: '2026-12-07' })).toBe('December 7');
    expect(periodLabel({ type: 'year', year: '2026' })).toBe('Year 2026');
  });
});
