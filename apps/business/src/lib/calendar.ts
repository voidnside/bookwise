/**
 * Calendar view model: URL params → view, plus pure helpers for navigation,
 * period matching, and titles. No Next.js or I/O imports — used by both the
 * server page (parsing) and the client calendar (navigation), and unit-tested.
 *
 * URL contract: exactly one of ?month=YYYY-MM | ?week=YYYY-MM-DD |
 * ?day=YYYY-MM-DD | ?year=YYYY. `week` takes any date inside the week.
 */

export type CalendarView =
  | { type: 'month'; month: string }
  | { type: 'week'; anchor: string }
  | { type: 'day'; date: string }
  | { type: 'year'; year: string };

export type CalendarParams = Partial<Record<'month' | 'year' | 'day' | 'week', string>>;

export type ViewType = CalendarView['type'];

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const YEAR_RE = /^\d{4}$/;
const DAY_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

/** True for a real calendar date (rejects e.g. 2026-02-31). */
export function isValidDayKey(s: string): boolean {
  if (!DAY_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** View params present in the URL (non-empty values), in precedence order. */
export function presentViewParams(params: CalendarParams): ViewType[] {
  const order: ViewType[] = ['day', 'week', 'month', 'year'];
  return order.filter((t) => {
    const v = params[t];
    return typeof v === 'string' && v.length > 0;
  });
}

/**
 * Parses the URL params into a view. Returns the most specific *valid* view
 * (day > week > month > year), or null when nothing valid is present.
 */
export function parseCalendarView(params: CalendarParams): CalendarView | null {
  const day = params.day;
  if (typeof day === 'string' && day.length > 0 && isValidDayKey(day)) {
    return { type: 'day', date: day };
  }
  const week = params.week;
  if (typeof week === 'string' && week.length > 0 && isValidDayKey(week)) {
    return { type: 'week', anchor: week };
  }
  const month = params.month;
  if (typeof month === 'string' && MONTH_RE.test(month)) {
    return { type: 'month', month };
  }
  const year = params.year;
  if (typeof year === 'string' && YEAR_RE.test(year)) {
    return { type: 'year', year };
  }
  return null;
}

/** The canonical single-param URL for a view. */
export function buildHref(view: CalendarView): string {
  switch (view.type) {
    case 'month':
      return `/calendar?month=${view.month}`;
    case 'week':
      return `/calendar?week=${view.anchor}`;
    case 'day':
      return `/calendar?day=${view.date}`;
    case 'year':
      return `/calendar?year=${view.year}`;
  }
}

function parseDay(dayKey: string): { y: number; m: number; d: number } {
  const [y, m, d] = dayKey.split('-').map(Number);
  return { y, m, d };
}

function formatDay(dt: Date): string {
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function addDays(dayKey: string, delta: number): string {
  const { y, m, d } = parseDay(dayKey);
  return formatDay(new Date(Date.UTC(y, m - 1, d + delta)));
}

/** Sunday-first week start for any date key. */
export function weekStart(dayKey: string): string {
  const { y, m, d } = parseDay(dayKey);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return formatDay(new Date(Date.UTC(y, m - 1, d - dt.getUTCDay())));
}

/** Steps a view one unit in the given direction, staying in its own type. */
export function shiftView(view: CalendarView, dir: -1 | 1): CalendarView {
  switch (view.type) {
    case 'month': {
      const [y, m] = view.month.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1 + dir, 1));
      return { type: 'month', month: `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}` };
    }
    case 'week':
      return { type: 'week', anchor: addDays(view.anchor, dir * 7) };
    case 'day':
      return { type: 'day', date: addDays(view.date, dir) };
    case 'year':
      return { type: 'year', year: pad(Number(view.year) + dir, 4) };
  }
}

/** Today's key in the given timezone. */
export function todayKey(timezone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: timezone,
  }).format(new Date());
}

/** The view of "now" for a given view type. `today` is a YYYY-MM-DD key. */
export function currentView(type: ViewType, today: string): CalendarView {
  switch (type) {
    case 'month':
      return { type: 'month', month: today.slice(0, 7) };
    case 'week':
      return { type: 'week', anchor: weekStart(today) };
    case 'day':
      return { type: 'day', date: today };
    case 'year':
      return { type: 'year', year: today.slice(0, 4) };
  }
}

/** The date a view is "focused" on — used when switching view types. */
export function focusDate(view: CalendarView, today: string): string {
  switch (view.type) {
    case 'day':
      return view.date;
    case 'week':
      return view.anchor;
    case 'month':
      return today.startsWith(view.month) ? today : `${view.month}-15`;
    case 'year':
      return today.startsWith(view.year) ? today : `${view.year}-06-15`;
  }
}

/**
 * Switches view type while keeping the temporal position: the target view is
 * built around the current view's focus date.
 */
export function convertView(view: CalendarView, target: ViewType, today: string): CalendarView {
  const focus = focusDate(view, today);
  switch (target) {
    case 'month':
      return { type: 'month', month: focus.slice(0, 7) };
    case 'week':
      return { type: 'week', anchor: focus };
    case 'day':
      return { type: 'day', date: focus };
    case 'year':
      return { type: 'year', year: focus.slice(0, 4) };
  }
}

/** Whether an appointment's local day (YYYY-MM-DD) falls inside the view. */
export function matchesView(view: CalendarView, dayKey: string): boolean {
  switch (view.type) {
    case 'month':
      return dayKey.startsWith(view.month);
    case 'day':
      return dayKey === view.date;
    case 'week': {
      const start = weekStart(view.anchor);
      const end = addDays(start, 6);
      return dayKey >= start && dayKey <= end;
    }
    case 'year':
      return dayKey.startsWith(view.year);
  }
}

const MONTH_ABBR = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Formats a YYYY-MM-DD key as a calendar date (no timezone math involved). */
export function formatDayKey(key: string): string {
  const { y, m, d } = parseDay(key);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${WEEKDAY_NAMES[weekday]}, ${MONTH_NAMES[m - 1]} ${d}, ${y}`;
}

/** Human title for the calendar header, per view type. */
export function viewTitle(view: CalendarView): string {
  switch (view.type) {
    case 'month': {
      const [y, m] = view.month.split('-').map(Number);
      return `${MONTH_NAMES[m - 1]} ${y}`;
    }
    case 'day':
      return formatDayKey(view.date);
    case 'week': {
      const start = weekStart(view.anchor);
      const end = addDays(start, 6);
      const s = parseDay(start);
      const e = parseDay(end);
      if (start.slice(0, 7) === end.slice(0, 7)) {
        return `${MONTH_ABBR[s.m - 1]} ${s.d} – ${e.d}, ${e.y}`;
      }
      if (s.y === e.y) {
        return `${MONTH_ABBR[s.m - 1]} ${s.d} – ${MONTH_ABBR[e.m - 1]} ${e.d}, ${e.y}`;
      }
      return `${MONTH_ABBR[s.m - 1]} ${s.d}, ${s.y} – ${MONTH_ABBR[e.m - 1]} ${e.d}, ${e.y}`;
    }
    case 'year':
      return view.year;
  }
}

/** Short label for the appointments pane, per view type. */
export function periodLabel(view: CalendarView): string {
  switch (view.type) {
    case 'month':
      return viewTitle(view);
    case 'day': {
      const { m, d } = parseDay(view.date);
      return `${MONTH_NAMES[m - 1]} ${d}`;
    }
    case 'week':
      return viewTitle(view);
    case 'year':
      return `Year ${view.year}`;
  }
}
