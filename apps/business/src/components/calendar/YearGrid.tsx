'use client';

import type { CalendarAppointment } from './helpers';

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
const WEEKDAY_LETTERS = [
  { id: 'sun', label: 'S', full: 'Sunday' },
  { id: 'mon', label: 'M', full: 'Monday' },
  { id: 'tue', label: 'T', full: 'Tuesday' },
  { id: 'wed', label: 'W', full: 'Wednesday' },
  { id: 'thu', label: 'T', full: 'Thursday' },
  { id: 'fri', label: 'F', full: 'Friday' },
  { id: 'sat', label: 'S', full: 'Saturday' },
];

const pad = (n: number): string => String(n).padStart(2, '0');

interface YearGridProps {
  year: string; // YYYY
  appointments: CalendarAppointment[];
  timezone: string;
  today: string;
  onOpenDay: (dayKey: string) => void;
  onOpenMonth: (month: string) => void;
}

/** Twelve mini-months. Days with appointments are marked; click drills down. */
export function YearGrid({
  year,
  appointments,
  timezone,
  today,
  onOpenDay,
  onOpenMonth,
}: YearGridProps) {
  const yearNum = Number(year);

  // Confirmed appointment counts by local day.
  const counts = new Map<string, number>();
  for (const a of appointments) {
    if (a.status !== 'confirmed') continue;
    const key = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: timezone,
    }).format(new Date(a.startMs));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: 12 }, (_, m) => {
          const monthNum = m + 1;
          const monthStr = `${year}-${pad(monthNum)}`;
          const firstWeekday = new Date(Date.UTC(yearNum, m, 1)).getUTCDay();
          const daysInMonth = new Date(Date.UTC(yearNum, monthNum, 0)).getUTCDate();
          const iso = (dt: Date) =>
            `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
          const cells: { key: string; day: number | null }[] = [];
          for (let i = 0; i < firstWeekday; i++) {
            cells.push({
              key: iso(new Date(Date.UTC(yearNum, m, 1 - (firstWeekday - i)))),
              day: null,
            });
          }
          for (let d = 1; d <= daysInMonth; d++) {
            cells.push({ key: `${year}-${pad(monthNum)}-${pad(d)}`, day: d });
          }
          let tail = 0;
          while (cells.length % 7 !== 0) {
            cells.push({
              key: iso(new Date(Date.UTC(yearNum, monthNum, daysInMonth + 1 + tail))),
              day: null,
            });
            tail++;
          }

          return (
            <div
              key={monthStr}
              className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <button
                type="button"
                onClick={() => onOpenMonth(monthStr)}
                aria-label={`Open ${monthStr}`}
                className="mb-2 w-full text-left text-sm font-semibold text-zinc-700 hover:text-indigo-600 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 dark:text-zinc-200 dark:hover:text-indigo-400"
              >
                {MONTH_ABBR[m]}
              </button>
              <div className="grid grid-cols-7 gap-y-1">
                {WEEKDAY_LETTERS.map((d) => (
                  <span
                    key={d.id}
                    className="text-center text-[10px] font-medium text-zinc-500 dark:text-zinc-400"
                  >
                    {d.label}
                    <span className="sr-only">{d.full}</span>
                  </span>
                ))}
                {cells.map((cell) => {
                  if (cell.day === null) return <span key={cell.key} />;
                  const key = cell.key;
                  const count = counts.get(key) ?? 0;
                  const isToday = key === today;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onOpenDay(key)}
                      aria-label={`Open ${key}${count ? `, ${count} appointments` : ''}`}
                      title={count ? `${count} appointment${count === 1 ? '' : 's'}` : undefined}
                      className={`relative mx-auto flex h-6 w-6 items-center justify-center rounded-full text-xs transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${
                        isToday
                          ? 'bg-indigo-600 font-semibold text-white'
                          : count > 0
                            ? 'font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/15'
                            : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {cell.day}
                      {count > 0 && (
                        <span
                          aria-hidden="true"
                          className="absolute -right-1.5 -top-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-indigo-600 px-0.5 text-[8px] font-semibold leading-none text-white"
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
