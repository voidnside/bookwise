'use client';

import { useActionState, useEffect, useMemo, useState } from 'react';
import { type BookingFormState, bookAppointment } from '@/lib/actions/booking';

interface Service {
  id: string;
  name: string;
  durationMinutes: number;
}

interface Props {
  businessSlug: string;
  businessId: string;
  service: Service;
  timezone: string;
}

const DATE_FMT = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC', // we format the YYYY-MM-DD string via UTC noon to avoid shifts
});

function formatSlot(startMs: number, timezone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: timezone,
  }).format(new Date(startMs));
}

function formatDay(dateStr: string): string {
  // Render the calendar date at UTC noon so no timezone shifts the day.
  return DATE_FMT.format(new Date(`${dateStr}T12:00:00Z`));
}

export function BookingWidget({ businessSlug, businessId, service, timezone }: Props) {
  const [dates, setDates] = useState<string[] | null>(null);
  const [date, setDate] = useState<string | null>(null);
  // Slots and selection are keyed by the date they belong to, so stale values
  // for a previous date read as "loading" instead of needing an effect reset.
  const [slotData, setSlotData] = useState<{ date: string; starts: number[] } | null>(null);
  const [selected, setSelected] = useState<{ date: string; start: number } | null>(null);
  const [state, formAction, pending] = useActionState<BookingFormState, FormData>(
    bookAppointment,
    {},
  );

  const starts = slotData && slotData.date === date ? slotData.starts : null;
  const selectedStart = selected && selected.date === date ? selected.start : null;

  // Load bookable dates once.
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/availability?slug=${encodeURIComponent(businessSlug)}&serviceId=${service.id}`)
      .then((r) => r.json())
      .then((data: { dates?: string[] }) => {
        if (!cancelled) {
          setDates(data.dates ?? []);
          if (data.dates && data.dates.length > 0) setDate((d) => d ?? data.dates![0]);
        }
      })
      .catch(() => {
        if (!cancelled) setDates([]);
      });
    return () => {
      cancelled = true;
    };
  }, [businessSlug, service.id]);

  // Load slots whenever the selected date changes.
  useEffect(() => {
    if (!date) return;
    let cancelled = false;
    fetch(
      `/api/availability?slug=${encodeURIComponent(businessSlug)}&serviceId=${service.id}&date=${date}`,
    )
      .then((r) => r.json())
      .then((data: { starts?: number[] }) => {
        if (!cancelled) setSlotData({ date, starts: data.starts ?? [] });
      })
      .catch(() => {
        if (!cancelled) setSlotData({ date, starts: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [businessSlug, service.id, date]);

  const hasConflict = Boolean(state.error);

  const timeLabel = useMemo(
    () => (selectedStart !== null ? formatSlot(selectedStart, timezone) : null),
    [selectedStart, timezone],
  );

  return (
    <div className="mt-4 border-t border-zinc-100 pt-4">
      {hasConflict && (
        <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {state.error}
        </p>
      )}

      {dates === null ? (
        <p className="text-sm text-zinc-500">Loading availability…</p>
      ) : dates.length === 0 ? (
        <p className="text-sm text-zinc-500">No available times in the booking window.</p>
      ) : (
        <>
          {/* Date picker */}
          <div className="flex gap-2 overflow-x-auto pb-2">
            {dates.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDate(d)}
                className={`shrink-0 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                  d === date
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300'
                }`}
              >
                {formatDay(d)}
              </button>
            ))}
          </div>

          {/* Time slots */}
          <div className="mt-3">
            {starts === null ? (
              <p className="text-sm text-zinc-500">Loading times…</p>
            ) : starts.length === 0 ? (
              <p className="text-sm text-zinc-500">No times left on this day.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                {starts.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => date && setSelected({ date, start: s })}
                    className={`rounded-lg border px-2 py-2 text-sm font-medium transition ${
                      s === selectedStart
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300'
                    }`}
                  >
                    {formatSlot(s, timezone)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Booking form */}
          {selectedStart !== null && (
            <form action={formAction} className="mt-4 grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="businessId" value={businessId} />
              <input type="hidden" name="serviceId" value={service.id} />
              <input type="hidden" name="date" value={date ?? ''} />
              <input type="hidden" name="startMs" value={selectedStart} />

              <label className="text-sm">
                <span className="mb-1 block font-medium text-zinc-700">Your name</span>
                <input
                  name="customerName"
                  required
                  maxLength={100}
                  autoComplete="name"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder="Jane Doe"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-zinc-700">Email</span>
                <input
                  name="customerEmail"
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="email"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder="jane@example.com"
                />
              </label>

              <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={pending}
                  className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {pending
                    ? 'Booking…'
                    : `Book ${service.name} · ${formatDay(date ?? '')} at ${timeLabel}`}
                </button>
                <span className="text-xs text-zinc-500">
                  {service.durationMinutes} min · no payment required
                </span>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
