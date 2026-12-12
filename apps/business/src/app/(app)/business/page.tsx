import { minutesToClock } from '@voidnside/availability';
import { businesses, db, scheduleExceptions, services, workingHours } from '@voidnside/db';
import { eq } from 'drizzle-orm';
import { ActionForm } from '@/components/ActionForm';
import { ConfirmActionButton } from '@/components/ConfirmActionButton';
import { CopyLinkButton } from '@/components/CopyLinkButton';
import { PriceInput } from '@/components/PriceInput';
import { WeeklyHoursEditor } from '@/components/WeeklyHoursEditor';
import { requireUser } from '@/lib/actions/auth';
import {
  addException,
  deleteService,
  removeException,
  saveService,
  saveSettings,
  saveWorkingHours,
} from '@/lib/actions/owner';
import { CUSTOMER_URL } from '@/lib/urls';

export const dynamic = 'force-dynamic';

const FALLBACK_ZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Tokyo',
  'Asia/Kolkata',
  'Australia/Sydney',
  'America/Toronto',
  'America/Sao_Paulo',
];

// Display order Monday-first.
const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function timezoneList(current: string): string[] {
  let list: string[] = [];
  try {
    list =
      (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.(
        'timeZone',
      ) ?? [];
  } catch {
    list = [];
  }
  if (list.length === 0) list = FALLBACK_ZONES;
  if (!list.includes(current)) list = [current, ...list];
  return list;
}

function formatDate(dateStr: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${dateStr}T12:00:00Z`));
}

function formatPrice(cents: number | null): string {
  if (cents === null) return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
}

export default async function BusinessPage() {
  const user = await requireUser();
  const businessRows = await db
    .select()
    .from(businesses)
    .where(eq(businesses.ownerId, user.id))
    .limit(1);
  const business = businessRows[0];
  if (!business) return null;

  const zones = timezoneList(business.timezone);

  const serviceRows = await db.select().from(services).where(eq(services.businessId, business.id));

  const hoursRows = await db
    .select()
    .from(workingHours)
    .where(eq(workingHours.businessId, business.id));
  const hoursByDay = new Map(hoursRows.map((h) => [h.weekday, h]));

  const exceptionRows = await db
    .select()
    .from(scheduleExceptions)
    .where(eq(scheduleExceptions.businessId, business.id));

  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: business.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 px-6 py-8">
      <h1 className="text-2xl font-bold tracking-tight dark:text-zinc-100">Business</h1>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Your details, opening hours, and the services customers can book.
      </p>

      <nav
        aria-label="Sections"
        className="sticky top-0 z-20 -mx-6 mt-4 flex gap-1 border-b border-zinc-200 bg-background/95 px-6 py-2 backdrop-blur dark:border-zinc-800"
      >
        {[
          { id: 'details', label: 'Details' },
          { id: 'hours', label: 'Hours' },
          { id: 'services', label: 'Services' },
        ].map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            {s.label}
          </a>
        ))}
      </nav>

      {/* ---------------- Business details ---------------- */}
      <section id="details" className="mt-8 scroll-mt-16">
        <h2 className="text-lg font-semibold dark:text-zinc-100">Business details</h2>

        <ActionForm action={saveSettings} className="mt-4 max-w-3xl space-y-4">
          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm">
                <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                  Business name
                </span>
                <input
                  name="name"
                  required
                  maxLength={100}
                  defaultValue={business.name}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                  Timezone
                </span>
                <select
                  name="timezone"
                  defaultValue={business.timezone}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
                >
                  {zones.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-xs text-zinc-500 dark:text-zinc-400">
                  Your weekly hours are interpreted in this timezone.
                </span>
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="font-semibold dark:text-zinc-100">Booking rules</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <label className="text-sm">
                <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                  Slot interval
                </span>
                <select
                  name="bookingIntervalMinutes"
                  defaultValue={business.bookingIntervalMinutes}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
                >
                  {[5, 10, 15, 20, 30, 60].map((m) => (
                    <option key={m} value={m}>
                      Every {m} min
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                  Lead time
                </span>
                <select
                  name="leadTimeMinutes"
                  defaultValue={business.leadTimeMinutes}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
                >
                  {[0, 30, 60, 120, 1440, 2880].map((m) => (
                    <option key={m} value={m}>
                      {m === 0 ? 'No lead time' : m < 60 ? `${m} min` : `${m / 60} h`}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                  Booking window
                </span>
                <select
                  name="horizonDays"
                  defaultValue={business.horizonDays}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
                >
                  {[7, 14, 30, 60, 90].map((d) => (
                    <option key={d} value={d}>
                      {d} days ahead
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-800/60">
              <span className="text-xs text-zinc-500 dark:text-zinc-400">Your public URL:</span>
              <code className="font-mono text-xs text-zinc-700 dark:text-zinc-300">
                {CUSTOMER_URL}/b/{business.slug}
              </code>
              <CopyLinkButton url={`${CUSTOMER_URL}/b/${business.slug}`} />
            </div>
          </div>

          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Save details
          </button>
        </ActionForm>
      </section>

      {/* ---------------- Hours ---------------- */}
      <section id="hours" className="mt-10 scroll-mt-16">
        <h2 className="text-lg font-semibold dark:text-zinc-100">Hours</h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Recurring weekly hours and one-off closures.
        </p>

        <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_340px]">
          <ActionForm action={saveWorkingHours} className="space-y-3">
            <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h3 className="font-semibold dark:text-zinc-100">Weekly schedule</h3>
              <div className="mt-4">
                <WeeklyHoursEditor
                  rows={DISPLAY_ORDER.map((wd) => {
                    const h = hoursByDay.get(wd);
                    return h
                      ? {
                          weekday: wd,
                          open: minutesToClock(h.openMinutes),
                          close: minutesToClock(h.closeMinutes),
                          closed: false,
                        }
                      : { weekday: wd, open: '09:00', close: '17:00', closed: true };
                  })}
                />
              </div>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Save hours
            </button>
          </ActionForm>

          <div className="space-y-6">
            <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h3 className="font-semibold dark:text-zinc-100">Block time off</h3>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                Holidays, vacations, or partial closures.
              </p>
              <ActionForm action={addException} className="mt-4 grid gap-3">
                <label className="text-sm">
                  <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                    Date
                  </span>
                  <input
                    type="date"
                    name="date"
                    required
                    min={today}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
                  />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                    To (optional)
                  </span>
                  <input
                    type="date"
                    name="endDate"
                    min={today}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
                  />
                  <span className="mt-1 block text-xs text-zinc-500 dark:text-zinc-400">
                    Set for a multi-day range (full-day closures).
                  </span>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-sm">
                    <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                      From (optional)
                    </span>
                    <input
                      type="time"
                      name="start"
                      step={900}
                      className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
                    />
                  </label>
                  <label className="text-sm">
                    <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                      To (optional)
                    </span>
                    <input
                      type="time"
                      name="end"
                      step={900}
                      className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
                    />
                  </label>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Leave both empty for a full-day closure.
                </p>
                <button
                  type="submit"
                  className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                >
                  Block time
                </button>
              </ActionForm>
            </div>

            {exceptionRows.length > 0 && (
              <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <h3 className="font-semibold dark:text-zinc-100">Blocked times</h3>
                <ul className="mt-3 space-y-2 text-sm">
                  {exceptionRows
                    .slice()
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .map((ex) => (
                      <li
                        key={ex.id}
                        className="flex items-center justify-between gap-2 dark:text-zinc-300"
                      >
                        <span>
                          {formatDate(ex.date)}
                          {ex.startMinutes !== null && (
                            <span className="text-zinc-500 dark:text-zinc-400">
                              {' '}
                              {minutesToClock(ex.startMinutes)}–{minutesToClock(ex.endMinutes!)}
                            </span>
                          )}
                        </span>
                        <ActionForm action={removeException}>
                          <input type="hidden" name="id" value={ex.id} />
                          <ConfirmActionButton
                            label="Remove"
                            confirmLabel="Confirm?"
                            className="font-medium text-red-600 hover:underline dark:text-red-400"
                          />
                        </ActionForm>
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ---------------- Services ---------------- */}
      <section id="services" className="mt-10 scroll-mt-16 pb-10">
        <h2 className="text-lg font-semibold dark:text-zinc-100">Services</h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          What customers can book, how long it takes, and what it costs.
        </p>

        <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-4">
            {serviceRows.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
                No services yet — add your first one on the right.
              </div>
            ) : (
              serviceRows.map((service) => (
                <details
                  key={service.id}
                  className="group rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between p-4">
                    <div>
                      <span className="font-medium dark:text-zinc-100">{service.name}</span>
                      {!service.isActive && (
                        <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                          Hidden
                        </span>
                      )}
                      <div className="text-sm text-zinc-500 dark:text-zinc-400">
                        {service.durationMinutes} min · {formatPrice(service.priceCents)}
                      </div>
                    </div>
                    <span className="text-sm text-indigo-600 group-open:hidden dark:text-indigo-400">
                      Edit →
                    </span>
                  </summary>

                  <div className="border-t border-zinc-100 p-4 dark:border-zinc-800">
                    <ActionForm action={saveService} className="grid gap-3 sm:grid-cols-2">
                      <input type="hidden" name="id" value={service.id} />
                      <label className="text-sm sm:col-span-2">
                        <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                          Name
                        </span>
                        <input
                          name="name"
                          required
                          maxLength={100}
                          defaultValue={service.name}
                          className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
                        />
                      </label>
                      <label className="text-sm sm:col-span-2">
                        <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                          Description
                        </span>
                        <textarea
                          name="description"
                          maxLength={500}
                          rows={2}
                          defaultValue={service.description}
                          className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
                        />
                      </label>
                      <label className="text-sm">
                        <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                          Duration (min)
                        </span>
                        <input
                          name="durationMinutes"
                          type="number"
                          min={5}
                          max={1440}
                          required
                          defaultValue={service.durationMinutes}
                          className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
                        />
                      </label>
                      <label htmlFor={`price-${service.id}`} className="text-sm">
                        <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                          Price (USD, optional)
                        </span>
                        <PriceInput
                          id={`price-${service.id}`}
                          defaultDollars={
                            service.priceCents !== null ? service.priceCents / 100 : null
                          }
                        />
                      </label>
                      <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                        <input
                          name="isActive"
                          type="checkbox"
                          defaultChecked={service.isActive}
                          className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-600"
                        />
                        Visible to customers
                      </label>
                      <div className="flex items-center gap-2 sm:justify-end">
                        <button
                          type="submit"
                          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
                        >
                          Save
                        </button>
                      </div>
                    </ActionForm>

                    <ActionForm action={deleteService} className="mt-3">
                      <input type="hidden" name="id" value={service.id} />
                      <ConfirmActionButton
                        label="Delete service"
                        confirmLabel="Confirm delete?"
                        className="text-sm font-medium text-red-600 hover:underline dark:text-red-400"
                        armedClassName="font-semibold text-red-700 dark:text-red-300"
                      />
                    </ActionForm>
                  </div>
                </details>
              ))
            )}
          </div>

          {/* Create form — first on narrow screens, right column on wide. */}
          <div className="order-first h-fit rounded-xl border border-zinc-200 bg-white p-5 lg:order-none dark:border-zinc-800 dark:bg-zinc-900">
            <h3 className="font-semibold dark:text-zinc-100">Add a service</h3>
            <ActionForm action={saveService} className="mt-4 grid gap-3">
              <label className="text-sm">
                <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                  Name
                </span>
                <input
                  name="name"
                  required
                  maxLength={100}
                  placeholder="Men's haircut"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
                />
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                  Description
                </span>
                <textarea
                  name="description"
                  maxLength={500}
                  rows={2}
                  placeholder="Optional details shown to customers"
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm">
                  <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                    Duration (min)
                  </span>
                  <input
                    name="durationMinutes"
                    type="number"
                    min={5}
                    max={1440}
                    required
                    defaultValue={30}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700"
                  />
                </label>
                <label htmlFor="price-new" className="text-sm">
                  <span className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                    Price (USD)
                  </span>
                  <PriceInput id="price-new" placeholder="Optional" />
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                <input
                  name="isActive"
                  type="checkbox"
                  defaultChecked
                  className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-600"
                />
                Visible to customers
              </label>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                Add service
              </button>
            </ActionForm>
          </div>
        </div>
      </section>
    </div>
  );
}
