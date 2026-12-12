'use client';

import { useEffect, useRef } from 'react';
import { formatDayKey } from '@/lib/calendar';
import { type CalendarAppointment, formatTime, localDayKey } from './helpers';

const WEEKDAYS = [
  { id: 'sun', label: 'S', full: 'Sunday' },
  { id: 'mon', label: 'M', full: 'Monday' },
  { id: 'tue', label: 'T', full: 'Tuesday' },
  { id: 'wed', label: 'W', full: 'Wednesday' },
  { id: 'thu', label: 'T', full: 'Thursday' },
  { id: 'fri', label: 'F', full: 'Friday' },
  { id: 'sat', label: 'S', full: 'Saturday' },
];

const pad = (n: number): string => String(n).padStart(2, '0');

interface MonthGridProps {
  month: string; // YYYY-MM
  appointments: CalendarAppointment[];
  timezone: string;
  today: string; // YYYY-MM-DD
  onOpenDay: (dayKey: string) => void;
  onSelect: (id: string) => void;
  /** PageUp/PageDown change the month (and keep focus on the same date). */
  onMonthChange?: (delta: -1 | 1) => void;
}

/** 6×7 month grid. Clicking a day opens the day view; a chip opens details. */
export function MonthGrid({
  month,
  appointments,
  timezone,
  today,
  onOpenDay,
  onSelect,
  onMonthChange,
}: MonthGridProps) {
  const [year, monthNum] = month.split('-').map(Number);
  const firstWeekday = new Date(Date.UTC(year, monthNum - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
  const pendingFocus = useRef<number | null>(null);

  // After PageUp/PageDown re-renders the month, restore focus to the same
  // day-of-month (clamped if the target month is shorter). `month` is the
  // trigger — the effect must run when it changes.
  useEffect(() => {
    if (pendingFocus.current === null) return;
    const [y, m] = month.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const day = Math.min(pendingFocus.current, lastDay);
    document
      .querySelector<HTMLButtonElement>(`[data-day-key="${y}-${pad(m)}-${pad(day)}"]`)
      ?.focus();
    pendingFocus.current = null;
  }, [month]);

  const cells: { key: string; day: number; inMonth: boolean }[] = [];
  for (let i = 0; i < firstWeekday; i++) {
    const d = new Date(Date.UTC(year, monthNum - 1, -i));
    cells.unshift({
      key: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
      day: d.getUTCDate(),
      inMonth: false,
    });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ key: `${year}-${pad(monthNum)}-${pad(d)}`, day: d, inMonth: true });
  }
  while (cells.length < 42) {
    const d = new Date(Date.UTC(year, monthNum, cells.length - firstWeekday - daysInMonth + 1));
    cells.push({
      key: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
      day: d.getUTCDate(),
      inMonth: false,
    });
  }

  // Confirmed appointments by local day.
  const byDay = new Map<string, CalendarAppointment[]>();
  for (const a of appointments) {
    if (a.status !== 'confirmed') continue;
    const key = localDayKey(a.startMs, timezone);
    const list = byDay.get(key);
    if (list) list.push(a);
    else byDay.set(key, [a]);
  }

  // Keyboard grid navigation: arrows move a day/week, Home/End the week,
  // PageUp/PageDown the month (focus follows the same date).
  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, day: number) => {
    const weekday = new Date(Date.UTC(year, monthNum - 1, day)).getUTCDay();
    let target: number | null = null;
    switch (e.key) {
      case 'ArrowLeft':
        target = day - 1;
        break;
      case 'ArrowRight':
        target = day + 1;
        break;
      case 'ArrowUp':
        target = day - 7;
        break;
      case 'ArrowDown':
        target = day + 7;
        break;
      case 'Home':
        target = day - weekday;
        break;
      case 'End':
        target = day + (6 - weekday);
        break;
      case 'PageUp':
        e.preventDefault();
        if (onMonthChange) {
          pendingFocus.current = day;
          onMonthChange(-1);
        }
        return;
      case 'PageDown':
        e.preventDefault();
        if (onMonthChange) {
          pendingFocus.current = day;
          onMonthChange(1);
        }
        return;
      default:
        return;
    }
    e.preventDefault();
    if (target === null || target < 1 || target > daysInMonth) return;
    document
      .querySelector<HTMLButtonElement>(`[data-day-key="${year}-${pad(monthNum)}-${pad(target)}"]`)
      ?.focus();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col p-4">
      <div className="grid shrink-0 grid-cols-7 border-b border-zinc-200 pb-1 dark:border-zinc-800">
        {WEEKDAYS.map((d) => (
          <div
            key={d.id}
            className="px-2 py-1 text-center text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-500"
          >
            {d.label}
            <span className="sr-only">{d.full}</span>
          </div>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-6 gap-px overflow-hidden rounded-b-xl border-x border-b border-zinc-200 bg-zinc-200 dark:border-zinc-800 dark:bg-zinc-800">
        {cells.map((cell) => {
          const dayAppts = cell.inMonth ? (byDay.get(cell.key) ?? []) : [];
          const isToday = cell.key === today;
          return (
            <div
              key={cell.key}
              className={`relative flex min-h-0 flex-col gap-0.5 overflow-hidden p-1.5 ${
                cell.inMonth ? 'bg-white dark:bg-zinc-900' : 'bg-zinc-50 dark:bg-zinc-950'
              }`}
            >
              {cell.inMonth ? (
                <>
                  {/* Full-cell day button sits behind the chips. */}
                  <button
                    type="button"
                    data-day-key={cell.key}
                    onClick={() => onOpenDay(cell.key)}
                    onKeyDown={(e) => handleKeyDown(e, cell.day)}
                    aria-label={`Open ${formatDayKey(cell.key)}`}
                    className="absolute inset-0 transition-colors hover:bg-indigo-50/70 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 dark:hover:bg-indigo-500/10"
                  />
                  <span className="pointer-events-none relative">
                    <span
                      className={`text-xs font-medium ${
                        isToday
                          ? 'flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white'
                          : 'text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {cell.day}
                    </span>
                  </span>
                  <span className="pointer-events-none relative flex min-h-0 flex-col gap-0.5 overflow-hidden">
                    {dayAppts.slice(0, 3).map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelect(a.id);
                        }}
                        aria-label={`${formatTime(a.startMs, timezone)} · ${a.customerName} — appointment details`}
                        className="pointer-events-auto truncate rounded bg-indigo-100 px-1 py-0.5 text-left text-[11px] font-medium text-indigo-700 hover:bg-indigo-200 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 dark:bg-indigo-500/20 dark:text-indigo-300 dark:hover:bg-indigo-500/30"
                      >
                        {formatTime(a.startMs, timezone)} · {a.customerName}
                      </button>
                    ))}
                    {dayAppts.length > 3 && (
                      <span className="truncate px-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                        +{dayAppts.length - 3} more
                      </span>
                    )}
                  </span>
                </>
              ) : (
                <span className="text-xs font-medium text-zinc-300 dark:text-zinc-400">
                  {cell.day}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
