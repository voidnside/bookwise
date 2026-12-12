'use client';

import { useState } from 'react';
import { ActionForm } from '@/components/ActionForm';
import { ConfirmActionButton } from '@/components/ConfirmActionButton';
import {
  ownerCancelAppointment,
  ownerReinstateAppointment,
  ownerRescheduleAppointment,
} from '@/lib/actions/owner';
import {
  type CalendarAppointment,
  formatPrice,
  formatTime,
  localDayKey,
  minutesOfDay,
} from './helpers';
import { SlotPicker } from './SlotPicker';

interface DetailsPaneProps {
  appointment: CalendarAppointment;
  timezone: string;
  onClose: () => void;
}

/** Third-column details for the selected appointment, with move/undo actions. */
export function DetailsPane({ appointment, timezone, onClose }: DetailsPaneProps) {
  const a = appointment;
  const cancelled = a.status === 'cancelled';
  const [showReschedule, setShowReschedule] = useState(false);
  const [date, setDate] = useState(() => localDayKey(a.startMs, timezone));
  const [startMs, setStartMs] = useState<number | null>(a.startMs);

  return (
    <aside className="flex w-[360px] max-w-[85vw] shrink-0 flex-col border-l border-zinc-200 bg-white fixed inset-y-0 right-0 z-40 shadow-2xl lg:static lg:z-auto lg:shadow-none dark:border-zinc-800 dark:bg-zinc-900">
      <header className="flex items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold dark:text-zinc-100">Appointment</h2>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
              cancelled
                ? 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
            }`}
          >
            {cancelled ? 'Cancelled' : 'Confirmed'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close appointment"
          className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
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

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-zinc-500 dark:text-zinc-400">Service</dt>
            <dd className="mt-0.5 font-medium dark:text-zinc-100">
              {a.serviceName}{' '}
              <span className="font-normal text-zinc-500 dark:text-zinc-400">
                ({a.durationMinutes} min · {formatPrice(a.priceCents)})
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500 dark:text-zinc-400">When</dt>
            <dd className="mt-0.5 font-medium dark:text-zinc-100">
              {new Intl.DateTimeFormat('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
                timeZone: timezone,
              }).format(new Date(a.startMs))}
              <br />
              {formatTime(a.startMs, timezone)} – {formatTime(a.endMs, timezone)}
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500 dark:text-zinc-400">Customer</dt>
            <dd className="mt-0.5 font-medium dark:text-zinc-100">{a.customerName}</dd>
            <dd className="text-zinc-500 dark:text-zinc-400">
              <a
                href={`mailto:${a.customerEmail}`}
                className="hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
              >
                {a.customerEmail}
              </a>
            </dd>
          </div>
          {cancelled && a.cancelledAtMs !== null && (
            <div>
              <dt className="text-zinc-500 dark:text-zinc-400">Cancelled</dt>
              <dd className="mt-0.5 text-zinc-500 dark:text-zinc-400">
                {new Intl.DateTimeFormat('en-US', {
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                  timeZone: timezone,
                }).format(new Date(a.cancelledAtMs))}{' '}
                at {formatTime(a.cancelledAtMs, timezone)}
              </dd>
            </div>
          )}
        </dl>

        {/* Reschedule */}
        {showReschedule && !cancelled && (
          <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-800/50">
            <p className="mb-2 text-sm font-medium dark:text-zinc-200">Move appointment</p>
            <ActionForm
              action={ownerRescheduleAppointment}
              onSuccess={() => setShowReschedule(false)}
              className="grid gap-3"
            >
              <input type="hidden" name="id" value={a.id} />
              <SlotPicker
                date={date}
                serviceId={a.serviceId}
                timezone={timezone}
                value={startMs}
                excludeId={a.id}
                preferredMinutes={minutesOfDay(a.startMs, timezone)}
                onDateChange={setDate}
                onChange={setStartMs}
              />
              <input type="hidden" name="startMs" value={startMs ?? ''} />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={startMs === null}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Move
                </button>
                <button
                  type="button"
                  onClick={() => setShowReschedule(false)}
                  className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
              </div>
            </ActionForm>
          </div>
        )}
      </div>

      <footer className="space-y-2 border-t border-zinc-200 p-4 dark:border-zinc-800">
        {/* Single stable ActionForm: rendering two conditional forms here would
            remount on status change and discard the action's result (toast). */}
        <ActionForm action={cancelled ? ownerReinstateAppointment : ownerCancelAppointment}>
          <input type="hidden" name="id" value={a.id} />
          {cancelled ? (
            <button
              type="submit"
              className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Reinstate appointment
            </button>
          ) : (
            <>
              {!showReschedule && (
                <button
                  type="button"
                  onClick={() => setShowReschedule(true)}
                  className="w-full rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-600 hover:border-indigo-300 hover:text-indigo-600 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-indigo-500 dark:hover:text-indigo-400"
                >
                  Reschedule…
                </button>
              )}
              <ConfirmActionButton
                label="Cancel appointment"
                confirmLabel="Confirm — cancel appointment"
                className="w-full rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-600 hover:border-red-300 hover:text-red-600 dark:border-zinc-700 dark:text-zinc-400"
                armedClassName="border-red-300 bg-red-50 font-semibold text-red-600 dark:border-red-500/50 dark:bg-red-500/10 dark:text-red-400"
              />
            </>
          )}
        </ActionForm>
      </footer>
    </aside>
  );
}
