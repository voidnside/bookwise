'use client';

import { useEffect, useRef } from 'react';
import {
  type CalendarAppointment,
  formatTime,
  HOUR_PX,
  hourLabel,
  localDayKey,
  minutesOfDay,
} from './helpers';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const WEEKDAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function dayParts(dayKey: string): { year: number; month: number; day: number } {
  const [y, m, d] = dayKey.split('-').map(Number);
  return { year: y, month: m, day: d };
}

interface TimeGridProps {
  days: string[]; // 7 keys for week view, 1 for day view
  appointments: CalendarAppointment[];
  timezone: string;
  today: string;
  intervalMinutes: number;
  /** Business open/close (minutes) — enables the compact "business hours" zoom. */
  hoursRange: { openMinutes: number; closeMinutes: number } | null;
  /** When true, show business hours ±1h instead of all 24 hours. */
  fitHours: boolean;
  onOpenDay: (dayKey: string) => void;
  onSelect: (id: string) => void;
  /** Clicking empty grid space prefills the create form at that time. */
  onSlotClick?: (date: string, minutes: number) => void;
}

/**
 * Hour-gridded timeline used by both the week (7 columns) and day
 * (1 column) views. Columns are days; blocks are positioned by wall-clock
 * time in the business timezone. Auto-scrolls to now/first appointment on
 * navigation, and empty space opens the create form.
 */
export function TimeGrid({
  days,
  appointments,
  timezone,
  today,
  intervalMinutes,
  hoursRange,
  fitHours,
  onOpenDay,
  onSelect,
  onSlotClick,
}: TimeGridProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const appointmentsRef = useRef(appointments);
  appointmentsRef.current = appointments;

  const daysKey = days.join(',');
  const now = new Date();
  const nowMinutes = minutesOfDay(now.getTime(), timezone);

  // Visible range: business hours ±1h (fit) or the full day.
  const rangeStart =
    fitHours && hoursRange ? Math.max(0, Math.floor(hoursRange.openMinutes / 60) * 60 - 60) : 0;
  const rangeEnd =
    fitHours && hoursRange
      ? Math.min(1440, Math.ceil(hoursRange.closeMinutes / 60) * 60 + 60)
      : 1440;
  const visibleHours = HOURS.filter((h) => h * 60 >= rangeStart && h * 60 < rangeEnd);
  const gridHeight = ((rangeEnd - rangeStart) / 60) * HOUR_PX;

  // Scroll to now (when viewing today) or the first appointment of the
  // period, else ~8 AM — never open on midnight. Runs on view navigation
  // only, so data refreshes don't yank the user's scroll position.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const dayList = daysKey.split(',');
    let anchorMinutes: number;
    if (dayList.includes(today)) {
      anchorMinutes = minutesOfDay(Date.now(), timezone);
    } else {
      const first = appointmentsRef.current
        .filter(
          (a) => a.status === 'confirmed' && dayList.includes(localDayKey(a.startMs, timezone)),
        )
        .map((a) => minutesOfDay(a.startMs, timezone))
        .sort((a, b) => a - b)[0];
      anchorMinutes = first ?? rangeStart + 60;
    }
    anchorMinutes = Math.min(Math.max(anchorMinutes, rangeStart), rangeEnd - 1);
    el.scrollTop = Math.max(0, ((anchorMinutes - rangeStart) / 60) * HOUR_PX - 90);
  }, [daysKey, today, timezone, rangeStart, rangeEnd]);

  const byDay = new Map<string, CalendarAppointment[]>();
  for (const a of appointments) {
    const key = localDayKey(a.startMs, timezone);
    const list = byDay.get(key);
    if (list) list.push(a);
    else byDay.set(key, [a]);
  }

  const template = `56px repeat(${days.length}, minmax(0, 1fr))`;

  const handleColumnClick = (e: React.MouseEvent<HTMLElement>, date: string) => {
    if (!onSlotClick) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const raw = rangeStart + (y / HOUR_PX) * 60;
    const snapped = Math.round(raw / intervalMinutes) * intervalMinutes;
    const minutes = Math.min(Math.max(snapped, rangeStart), rangeEnd - intervalMinutes);
    onSlotClick(date, minutes);
  };
  // Clicking the empty grid background is a pointer-only shortcut; keyboard
  // users get the same flow via the "+ New" button in the header.

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Day headers */}
      <div
        className="grid shrink-0 border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
        style={{ gridTemplateColumns: template }}
      >
        <div className="border-r border-zinc-200 dark:border-zinc-800" />
        {days.map((dayKey) => {
          const { year, month, day } = dayParts(dayKey);
          const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
          const isToday = dayKey === today;
          return (
            <button
              key={dayKey}
              type="button"
              onClick={() => onOpenDay(dayKey)}
              aria-label={`Open ${WEEKDAY_ABBR[weekday]}, day ${day}`}
              className={`flex flex-col items-center gap-0.5 border-r border-zinc-200 px-2 py-2 transition-colors last:border-r-0 hover:bg-indigo-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 dark:border-zinc-800 dark:hover:bg-indigo-500/10 ${
                isToday ? 'bg-indigo-50/60 dark:bg-indigo-500/10' : ''
              }`}
            >
              <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                {WEEKDAY_ABBR[weekday]}
              </span>
              <span
                className={`flex h-6 w-6 items-center justify-center text-sm font-medium ${
                  isToday
                    ? 'rounded-full bg-indigo-600 text-white'
                    : 'text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {day}
              </span>
            </button>
          );
        })}
      </div>

      {/* Scrollable hour grid */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        <div className="relative" style={{ height: gridHeight }}>
          <div className="grid h-full" style={{ gridTemplateColumns: template }}>
            {/* Hour gutter */}
            <div className="relative border-r border-zinc-200 dark:border-zinc-800">
              {visibleHours.map((h) => (
                <span
                  key={h}
                  className="absolute right-2 text-[11px] text-zinc-500 dark:text-zinc-500"
                  style={{ top: ((h * 60 - rangeStart) / 60) * HOUR_PX + 3 }}
                >
                  {hourLabel(h)}
                </span>
              ))}
            </div>

            {/* Day columns */}
            {days.map((dayKey) => {
              const dayAppts = byDay.get(dayKey) ?? [];
              return (
                <div
                  key={dayKey}
                  className="relative border-r border-zinc-200 last:border-r-0 dark:border-zinc-800"
                >
                  {/* Empty-space shortcut: click anywhere to prefill create at
                      that time. Out of tab order — keyboard users have "+ New". */}
                  {onSlotClick && (
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={`New appointment on ${dayKey}`}
                      onClick={(e) => handleColumnClick(e, dayKey)}
                      className="absolute inset-0 z-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
                    />
                  )}
                  {visibleHours.map((h) => (
                    <div
                      key={h}
                      className="pointer-events-none absolute left-0 right-0 border-t border-zinc-100 dark:border-zinc-800/70"
                      style={{ top: ((h * 60 - rangeStart) / 60) * HOUR_PX }}
                    />
                  ))}

                  {dayAppts.map((a) => {
                    const startMin = minutesOfDay(a.startMs, timezone);
                    const endMinRaw = minutesOfDay(a.endMs, timezone);
                    // Guard against end ≤ start (midnight/DST edge): use duration.
                    const endMin = endMinRaw > startMin ? endMinRaw : startMin + a.durationMinutes;
                    // Clip to the visible range; skip blocks outside it.
                    const visStart = Math.max(startMin, rangeStart);
                    const visEnd = Math.min(endMin, rangeEnd);
                    if (visEnd <= visStart) return null;
                    const top = ((visStart - rangeStart) / 60) * HOUR_PX;
                    const height = Math.max(((visEnd - visStart) / 60) * HOUR_PX, 18);
                    const cancelled = a.status === 'cancelled';
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelect(a.id);
                        }}
                        aria-label={`${formatTime(a.startMs, timezone)} ${a.customerName} — appointment details`}
                        style={{ top, height }}
                        className={`absolute left-0.5 right-0.5 z-10 overflow-hidden rounded-md border px-1.5 py-0.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${
                          cancelled
                            ? 'border-zinc-200 bg-zinc-100 text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400'
                            : 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:border-indigo-400 dark:border-indigo-500/40 dark:bg-indigo-500/20 dark:text-indigo-200 dark:hover:border-indigo-400'
                        }`}
                      >
                        <span className="block truncate text-[11px] font-semibold leading-tight">
                          {formatTime(a.startMs, timezone)}
                          {cancelled ? ' · Cancelled' : ''}
                        </span>
                        <span
                          className={`block truncate text-xs leading-tight ${cancelled ? 'line-through' : ''}`}
                        >
                          {a.customerName}
                        </span>
                        {height > 44 && (
                          <span className="block truncate text-[11px] leading-tight opacity-70">
                            {a.serviceName}
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {/* Now line */}
                  {dayKey === today && nowMinutes >= rangeStart && nowMinutes <= rangeEnd && (
                    <div
                      className="pointer-events-none absolute left-0 right-0 z-20 h-0.5 bg-red-500"
                      style={{ top: ((nowMinutes - rangeStart) / 60) * HOUR_PX }}
                      aria-hidden="true"
                    >
                      <span className="absolute -left-1 -top-1 h-2 w-2 rounded-full bg-red-500" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
