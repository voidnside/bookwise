'use client';

import { useState } from 'react';
import { ActionForm } from '@/components/ActionForm';
import { ownerCreateAppointment } from '@/lib/actions/owner';
import { SlotPicker } from './SlotPicker';

export interface CreatePrefill {
  date: string; // YYYY-MM-DD
  minutes: number | null; // preferred wall-clock minutes since midnight
}

interface ServiceOption {
  id: string;
  name: string;
  durationMinutes: number;
}

interface CreateAppointmentPanelProps {
  services: ServiceOption[];
  timezone: string;
  prefill: CreatePrefill;
  onClose: () => void;
}

/** Right-side panel for booking an appointment for a customer. */
export function CreateAppointmentPanel({
  services,
  timezone,
  prefill,
  onClose,
}: CreateAppointmentPanelProps) {
  const [serviceId, setServiceId] = useState(services[0]?.id ?? '');
  const [date, setDate] = useState(prefill.date);
  const [startMs, setStartMs] = useState<number | null>(null);

  return (
    <aside className="flex w-[360px] max-w-[85vw] shrink-0 flex-col border-l border-zinc-200 bg-white fixed inset-y-0 right-0 z-40 shadow-2xl lg:static lg:z-auto lg:shadow-none dark:border-zinc-800 dark:bg-zinc-900">
      <header className="flex items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <h2 className="font-semibold dark:text-zinc-100">New appointment</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close new appointment"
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
        {services.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Add a service first — bookings need one.
          </p>
        ) : (
          <ActionForm action={ownerCreateAppointment} onSuccess={onClose} className="grid gap-4">
            <label className="text-sm">
              <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                Service
              </span>
              <select
                name="serviceId"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.durationMinutes} min)
                  </option>
                ))}
              </select>
            </label>

            <SlotPicker
              date={date}
              serviceId={serviceId}
              timezone={timezone}
              value={startMs}
              preferredMinutes={prefill.minutes}
              onDateChange={setDate}
              onChange={setStartMs}
            />
            <input type="hidden" name="startMs" value={startMs ?? ''} />

            <label className="text-sm">
              <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                Customer name
              </span>
              <input
                name="customerName"
                required
                maxLength={100}
                placeholder="Jane Doe"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                Customer email
              </span>
              <input
                name="customerEmail"
                type="email"
                required
                placeholder="jane@example.com"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
              />
            </label>

            <button
              type="submit"
              disabled={startMs === null}
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Book appointment
            </button>
          </ActionForm>
        )}
      </div>
    </aside>
  );
}
