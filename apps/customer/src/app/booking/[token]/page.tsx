import { customerCanCancel, nowMs } from '@voidnside/booking';
import { appointments, businesses, db, services } from '@voidnside/db';
import { eq } from 'drizzle-orm';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CancelButton } from '@/components/CancelButton';
import { MARKETING_URL } from '@/lib/urls';

export const dynamic = 'force-dynamic';

function formatInTz(date: Date, timezone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: timezone,
  }).format(date);
}

function formatDateOnly(date: Date, timezone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: timezone,
  }).format(date);
}

/**
 * Public confirmation page reached after booking (and used for cancellation).
 * Access is capability-based: the URL contains a 256-bit random token.
 */
export default async function BookingConfirmationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{16,}$/.test(token)) notFound();

  const { createHash } = await import('node:crypto');
  const tokenHash = createHash('sha256').update(token).digest('hex');

  const rows = await db
    .select({
      appointment: appointments,
      businessName: businesses.name,
      businessSlug: businesses.slug,
      businessTimezone: businesses.timezone,
      serviceName: services.name,
      serviceDuration: services.durationMinutes,
    })
    .from(appointments)
    .innerJoin(businesses, eq(appointments.businessId, businesses.id))
    .innerJoin(services, eq(appointments.serviceId, services.id))
    .where(eq(appointments.cancelTokenHash, tokenHash))
    .limit(1);

  if (rows.length === 0) notFound();
  const row = rows[0];
  const appt = row.appointment;
  const now = nowMs();
  const cancelled = appt.status === 'cancelled';
  const canCancel = !cancelled && customerCanCancel(appt.startAt, now);

  return (
    <main className="flex flex-1 flex-col items-center py-16">
      <div className="w-full max-w-lg rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div
          className={`mb-4 inline-flex rounded-full px-3 py-1 text-sm font-medium ${
            cancelled ? 'bg-zinc-100 text-zinc-600' : 'bg-emerald-100 text-emerald-800'
          }`}
        >
          {cancelled ? 'Cancelled' : 'Confirmed'}
        </div>

        <h1 className="text-2xl font-bold tracking-tight">
          {cancelled ? 'Appointment cancelled' : "You're booked!"}
        </h1>

        <dl className="mt-6 grid gap-4 text-sm">
          <div>
            <dt className="font-medium text-zinc-500">Service</dt>
            <dd className="text-zinc-900">
              {row.serviceName} · {row.serviceDuration} min
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">When</dt>
            <dd className="text-zinc-900">
              {cancelled
                ? formatDateOnly(appt.startAt, row.businessTimezone)
                : formatInTz(appt.startAt, row.businessTimezone)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Business</dt>
            <dd className="text-zinc-900">{row.businessName}</dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Booked for</dt>
            <dd className="text-zinc-900">
              {appt.customerName} · {appt.customerEmail}
            </dd>
          </div>
        </dl>

        <div className="mt-8 border-t border-zinc-100 pt-6">
          {cancelled ? (
            <p className="text-sm text-zinc-600">
              This appointment has been cancelled.{' '}
              <Link
                href={`/b/${row.businessSlug}`}
                className="font-medium text-indigo-600 hover:underline"
              >
                Book another time →
              </Link>
            </p>
          ) : canCancel ? (
            <div className="space-y-3">
              <p className="text-sm text-zinc-600">
                Need to change your plans? You can cancel free of charge until 2 hours before your
                appointment.
              </p>
              <CancelButton token={token} />
            </div>
          ) : (
            <p className="text-sm text-zinc-600">
              This appointment is too close to its start time to cancel online. Please contact{' '}
              {row.businessName} directly.
            </p>
          )}
        </div>

        <p className="mt-6 text-xs text-zinc-400">
          Keep this link — it&apos;s your private access to this booking.
        </p>
      </div>

      <Link
        href={MARKETING_URL}
        className="mt-6 text-sm font-medium text-indigo-600 hover:underline"
      >
        ← Back to Bookwise
      </Link>
    </main>
  );
}
