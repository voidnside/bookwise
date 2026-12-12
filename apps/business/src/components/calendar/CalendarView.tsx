'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  addDays,
  buildHref,
  type CalendarView as CalendarViewModel,
  convertView,
  currentView,
  focusDate,
  matchesView,
  periodLabel,
  shiftView,
  type ViewType,
  viewTitle,
  weekStart,
} from '@/lib/calendar';
import { CreateAppointmentPanel, type CreatePrefill } from './CreateAppointmentPanel';
import { DetailsPane } from './DetailsPane';
import { type CalendarAppointment, formatTime, localDayKey } from './helpers';
import { MonthGrid } from './MonthGrid';
import { TimeGrid } from './TimeGrid';
import { YearGrid } from './YearGrid';

const VIEW_TYPES: { type: ViewType; label: string }[] = [
  { type: 'month', label: 'Month' },
  { type: 'week', label: 'Week' },
  { type: 'day', label: 'Day' },
  { type: 'year', label: 'Year' },
];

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
const WD_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function shortDayLabel(dayKey: string): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${WD_ABBR[wd]}, ${MONTH_ABBR[m - 1]} ${d}`;
}

interface ServiceOption {
  id: string;
  name: string;
  durationMinutes: number;
}

interface CalendarViewProps {
  view: CalendarViewModel;
  appointments: CalendarAppointment[];
  timezone: string;
  businessName: string;
  today: string; // YYYY-MM-DD in the business timezone
  services: ServiceOption[];
  intervalMinutes: number;
  isDefaultView: boolean; // no URL param — free to adapt to small screens
  hoursRange: { openMinutes: number; closeMinutes: number } | null;
}

/**
 * The calendar shell: header (title, view switcher, period nav, new
 * appointment), the active view, the always-visible appointments pane for the
 * current period, and the details/create panes.
 */
export function CalendarView({
  view,
  appointments,
  timezone,
  businessName,
  today,
  services,
  intervalMinutes,
  isDefaultView,
  hoursRange,
}: CalendarViewProps) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState<CreatePrefill | null>(null);
  const [paneOpen, setPaneOpen] = useState(false); // mobile period pane
  const [fitHours, setFitHours] = useState(true); // week/day: zoom to business hours
  const adaptedRef = useRef(false);

  // Small screens: land in the day view (7-column week is unusable there),
  // but only when the URL didn't explicitly ask for a view.
  useEffect(() => {
    if (adaptedRef.current || !isDefaultView) return;
    if (window.matchMedia('(max-width: 767px)').matches) {
      adaptedRef.current = true;
      router.replace(buildHref(convertView(view, 'day', today)));
    }
  }, [isDefaultView, view, today, router]);

  // Selection belongs to a period: any navigation clears it.
  const go = (target: CalendarViewModel, replace = false) => {
    setSelectedId(null);
    setCreating(null);
    setPaneOpen(false);
    const url = buildHref(target);
    if (replace) router.replace(url);
    else router.push(url);
  };

  const openDay = (dayKey: string) => go({ type: 'day', date: dayKey });
  const openMonth = (month: string) => go({ type: 'month', month });

  const selectAppointment = (id: string) => {
    setCreating(null);
    setSelectedId(id);
    setPaneOpen(false);
  };

  const periodAppts = useMemo(
    () => appointments.filter((a) => matchesView(view, localDayKey(a.startMs, timezone))),
    [appointments, view, timezone],
  );

  const groups = useMemo(() => {
    const map = new Map<string, CalendarAppointment[]>();
    for (const a of periodAppts) {
      const key = localDayKey(a.startMs, timezone);
      const list = map.get(key);
      if (list) list.push(a);
      else map.set(key, [a]);
    }
    return map;
  }, [periodAppts, timezone]);

  const confirmedCount = periodAppts.filter((a) => a.status === 'confirmed').length;
  const cancelledCount = periodAppts.length - confirmedCount;

  const selected = selectedId ? (appointments.find((a) => a.id === selectedId) ?? null) : null;

  const weekDays =
    view.type === 'week'
      ? Array.from({ length: 7 }, (_, i) => addDays(weekStart(view.anchor), i))
      : [];

  const startCreate = (prefill: CreatePrefill) => {
    setSelectedId(null);
    setCreating(prefill);
    setPaneOpen(false);
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      {/* Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-bold tracking-tight dark:text-zinc-100">{viewTitle(view)}</h1>
          <span className="hidden text-sm text-zinc-500 dark:text-zinc-400 sm:inline">
            {businessName}
          </span>
          <span className="hidden text-xs text-zinc-400 dark:text-zinc-500 xl:inline">
            Times in {timezone.replace(/_/g, ' ')}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Mobile: appointments pane toggle */}
          <button
            type="button"
            onClick={() => setPaneOpen((v) => !v)}
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-600 hover:border-indigo-300 hover:text-indigo-600 lg:hidden dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-indigo-500 dark:hover:text-indigo-400"
          >
            Appointments · {periodAppts.length}
          </button>

          <button
            type="button"
            onClick={() => startCreate({ date: focusDate(view, today), minutes: null })}
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            + New
          </button>

          {/* Time range (week/day only) */}
          {(view.type === 'week' || view.type === 'day') && hoursRange && (
            <fieldset
              aria-label="Time range"
              className="hidden rounded-lg border border-zinc-200 p-0.5 sm:flex dark:border-zinc-700"
            >
              <button
                type="button"
                aria-pressed={fitHours}
                title="Show business hours"
                onClick={() => setFitHours(true)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                  fitHours
                    ? 'bg-indigo-600 text-white'
                    : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                }`}
              >
                Hours
              </button>
              <button
                type="button"
                aria-pressed={!fitHours}
                title="Show full day"
                onClick={() => setFitHours(false)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                  !fitHours
                    ? 'bg-indigo-600 text-white'
                    : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                }`}
              >
                24h
              </button>
            </fieldset>
          )}

          {/* View switcher */}
          <fieldset
            aria-label="Calendar view"
            className="hidden rounded-lg border border-zinc-200 p-0.5 sm:flex dark:border-zinc-700"
          >
            {VIEW_TYPES.map((v) => (
              <button
                key={v.type}
                type="button"
                aria-pressed={view.type === v.type}
                onClick={() => go(convertView(view, v.type, today))}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                  view.type === v.type
                    ? 'bg-indigo-600 text-white'
                    : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                }`}
              >
                {v.label}
              </button>
            ))}
          </fieldset>

          {/* Period nav */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => go(shiftView(view, -1), true)}
              aria-label="Previous period"
              className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:border-indigo-300 hover:text-indigo-600 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-indigo-500 dark:hover:text-indigo-400"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => go(currentView(view.type, today), true)}
              className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-600 hover:border-indigo-300 hover:text-indigo-600 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-indigo-500 dark:hover:text-indigo-400"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => go(shiftView(view, 1), true)}
              aria-label="Next period"
              className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:border-indigo-300 hover:text-indigo-600 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-indigo-500 dark:hover:text-indigo-400"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="m9 18 6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Body: view · always-visible period pane · details/create */}
      <div className="relative flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {view.type === 'month' && (
            <MonthGrid
              month={view.month}
              appointments={appointments}
              timezone={timezone}
              today={today}
              onOpenDay={openDay}
              onSelect={selectAppointment}
              onMonthChange={(delta) => go(shiftView(view, delta), true)}
            />
          )}
          {view.type === 'week' && (
            <TimeGrid
              days={weekDays}
              appointments={periodAppts}
              timezone={timezone}
              today={today}
              intervalMinutes={intervalMinutes}
              hoursRange={hoursRange}
              fitHours={fitHours}
              onOpenDay={openDay}
              onSelect={selectAppointment}
              onSlotClick={(date, minutes) => startCreate({ date, minutes })}
            />
          )}
          {view.type === 'day' && (
            <TimeGrid
              days={[view.date]}
              appointments={periodAppts}
              timezone={timezone}
              today={today}
              intervalMinutes={intervalMinutes}
              hoursRange={hoursRange}
              fitHours={fitHours}
              onOpenDay={openDay}
              onSelect={selectAppointment}
              onSlotClick={(date, minutes) => startCreate({ date, minutes })}
            />
          )}
          {view.type === 'year' && (
            <YearGrid
              year={view.year}
              appointments={appointments}
              timezone={timezone}
              today={today}
              onOpenDay={openDay}
              onOpenMonth={openMonth}
            />
          )}
        </div>

        {/* Always-visible appointments pane for the current period */}
        <aside
          className={`${
            paneOpen ? 'flex' : 'hidden'
          } fixed inset-y-0 right-0 z-30 w-80 max-w-[85vw] flex-col border-l border-zinc-200 bg-white shadow-2xl lg:static lg:z-auto lg:flex lg:max-w-none lg:shadow-none dark:border-zinc-800 dark:bg-zinc-900`}
        >
          <header className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
            <div>
              <p className="font-semibold dark:text-zinc-100">Appointments</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {periodLabel(view)} · {confirmedCount} confirmed
                {cancelledCount > 0 && ` · ${cancelledCount} cancelled`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPaneOpen(false)}
              aria-label="Close appointments pane"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 lg:hidden dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
              </svg>
            </button>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {periodAppts.length === 0 ? (
              <p className="p-3 text-sm text-zinc-500 dark:text-zinc-400">
                No appointments in this period.
              </p>
            ) : (
              [...groups.entries()].map(([dayKey, items]) => (
                <div key={dayKey} className="mb-2">
                  <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                    {shortDayLabel(dayKey)}
                  </p>
                  <ul className="space-y-1">
                    {items.map((a) => (
                      <li key={a.id}>
                        <button
                          type="button"
                          onClick={() => selectAppointment(a.id)}
                          aria-pressed={a.id === selectedId}
                          className={`w-full rounded-lg border px-3 py-2 text-left transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-zinc-900 ${
                            a.id === selectedId
                              ? 'border-indigo-300 bg-indigo-50 dark:border-indigo-500/50 dark:bg-indigo-500/15'
                              : 'border-zinc-200 hover:border-indigo-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:border-indigo-500/40 dark:hover:bg-zinc-800/60'
                          }`}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span
                              className={`text-sm font-medium ${
                                a.status === 'cancelled'
                                  ? 'text-zinc-500 line-through dark:text-zinc-500'
                                  : 'dark:text-zinc-100'
                              }`}
                            >
                              {formatTime(a.startMs, timezone)} · {a.customerName}
                            </span>
                            {a.status === 'cancelled' && (
                              <span className="rounded-full bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                                Cancelled
                              </span>
                            )}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-zinc-500 dark:text-zinc-400">
                            {a.serviceName} · {a.durationMinutes} min
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Selected appointment details */}
        {selected && (
          <DetailsPane
            appointment={selected}
            timezone={timezone}
            onClose={() => setSelectedId(null)}
          />
        )}

        {/* Create appointment */}
        {!selected && creating && (
          <CreateAppointmentPanel
            services={services}
            timezone={timezone}
            prefill={creating}
            onClose={() => setCreating(null)}
          />
        )}
      </div>
    </div>
  );
}
