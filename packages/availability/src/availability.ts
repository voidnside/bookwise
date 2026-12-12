// Availability engine — pure functions, no I/O.
//
// Slot model: candidates are generated on a fixed interval from each day's
// opening time. A slot [start, end) is available when:
//   1. its day has working hours and the slot fits before closing,
//   2. it is inside the booking window (lead time .. horizon),
//   3. it does not overlap any schedule exception (holiday / time off),
//   4. it does not overlap any confirmed appointment.
//
// All instants are epoch ms (UTC); wall-clock math happens in the business
// timezone. Intervals are half-open [start, end) so back-to-back bookings work.

import {
  addDaysToDateStr,
  localDateStr,
  parseDateStr,
  wallToUtc,
  weekdayOfDateStr,
} from './timezone';

export interface WorkingHours {
  /** 0 = Sunday .. 6 = Saturday */
  weekday: number;
  /** minutes from local midnight */
  openMinutes: number;
  closeMinutes: number;
}

export interface ScheduleException {
  /** local calendar date YYYY-MM-DD */
  date: string;
  /** null/null = whole day, otherwise partial block in local minutes */
  startMinutes: number | null;
  endMinutes: number | null;
}

export interface BusyInterval {
  start: number;
  end: number;
}

export interface BusinessSchedule {
  timezone: string;
  /** slot grid step in minutes */
  intervalMinutes: number;
  /** min minutes from "now" before a slot may start */
  leadTimeMinutes: number;
  /** how many days ahead bookings are accepted */
  horizonDays: number;
  workingHours: WorkingHours[];
  exceptions: ScheduleException[];
  /** confirmed appointments (UTC instants) */
  busy: BusyInterval[];
}

export interface Slot {
  start: number;
  end: number;
}

/** True if [s1, e1) and [s2, e2) overlap. Half-open: touching is not overlap. */
export function overlaps(s1: number, e1: number, s2: number, e2: number): boolean {
  return s1 < e2 && s2 < e1;
}

function hoursFor(schedule: BusinessSchedule, dateStr: string): WorkingHours | null {
  const weekday = weekdayOfDateStr(dateStr);
  return schedule.workingHours.find((h) => h.weekday === weekday) ?? null;
}

function exceptionsFor(schedule: BusinessSchedule, dateStr: string): ScheduleException[] {
  return schedule.exceptions.filter((ex) => ex.date === dateStr);
}

/**
 * Filter candidate slot starts to those where a service of `durationMinutes`
 * fits entirely inside working hours, avoids exceptions, and avoids busy time.
 */
export function filterSlots(
  schedule: BusinessSchedule,
  dateStr: string,
  durationMinutes: number,
  candidates: number[],
): number[] {
  const parsed = parseDateStr(dateStr);
  if (!parsed) return [];
  const hours = hoursFor(schedule, dateStr);
  if (!hours) return [];

  const { year, month, day } = parsed;
  const close = wallToUtc(year, month, day, hours.closeMinutes, schedule.timezone);
  const durationMs = durationMinutes * 60_000;
  const dayExceptions = exceptionsFor(schedule, dateStr);

  // Exception intervals as instants for this local day.
  const exceptionRanges: BusyInterval[] = dayExceptions.map((ex) => {
    if (ex.startMinutes === null || ex.endMinutes === null) {
      // Whole local day: from local midnight to next local midnight.
      const start = wallToUtc(year, month, day, 0, schedule.timezone);
      const next = addDaysToDateStr(dateStr, 1);
      const [ny, nm, nd] = next.split('-').map(Number);
      const end = wallToUtc(ny, nm, nd, 0, schedule.timezone);
      return { start, end };
    }
    return {
      start: wallToUtc(year, month, day, ex.startMinutes, schedule.timezone),
      end: wallToUtc(year, month, day, ex.endMinutes, schedule.timezone),
    };
  });

  const valid: number[] = [];
  for (const start of candidates) {
    const end = start + durationMs;
    if (end > close) continue;
    if (exceptionRanges.some((r) => overlaps(start, end, r.start, r.end))) continue;
    if (schedule.busy.some((b) => overlaps(start, end, b.start, b.end))) continue;
    valid.push(start);
  }
  return valid;
}

/** Full pipeline: slots for a date and service duration, ascending. */
export function getAvailableStarts(
  schedule: BusinessSchedule,
  dateStr: string,
  durationMinutes: number,
  now: number,
): number[] {
  const parsed = parseDateStr(dateStr);
  if (!parsed) return [];
  const hours = hoursFor(schedule, dateStr);
  if (!hours) return [];

  const { year, month, day } = parsed;
  const open = wallToUtc(year, month, day, hours.openMinutes, schedule.timezone);
  const close = wallToUtc(year, month, day, hours.closeMinutes, schedule.timezone);
  const stepMs = schedule.intervalMinutes * 60_000;
  const durationMs = durationMinutes * 60_000;
  const leadCutoff = now + schedule.leadTimeMinutes * 60_000;

  const today = localDateStr(now, schedule.timezone);
  const horizonEnd = addDaysToDateStr(today, schedule.horizonDays);
  if (dateStr < today || dateStr > horizonEnd) return [];

  const candidates: number[] = [];
  const maxStarts = Math.max(0, Math.floor((close - open - durationMs) / stepMs));
  for (let i = 0; i <= maxStarts; i++) {
    const start = open + i * stepMs;
    if (start < leadCutoff) continue;
    candidates.push(start);
  }
  return filterSlots(schedule, dateStr, durationMinutes, candidates);
}

/** Dates (YYYY-MM-DD) that have at least one slot, for the date picker. */
export function getBookableDates(
  schedule: BusinessSchedule,
  durationMinutes: number,
  now: number,
): string[] {
  const today = localDateStr(now, schedule.timezone);
  const dates: string[] = [];
  for (let i = 0; i <= schedule.horizonDays; i++) {
    const dateStr = addDaysToDateStr(today, i);
    if (getAvailableStarts(schedule, dateStr, durationMinutes, now).length > 0) {
      dates.push(dateStr);
    }
  }
  return dates;
}

/** True when [start, start+duration) is bookable for this schedule. */
export function isSlotAvailable(
  schedule: BusinessSchedule,
  dateStr: string,
  durationMinutes: number,
  start: number,
  now: number,
): boolean {
  return getAvailableStarts(schedule, dateStr, durationMinutes, now).includes(start);
}
