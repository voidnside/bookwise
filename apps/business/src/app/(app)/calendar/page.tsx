import { appointments, businesses, db, services, workingHours } from '@voidnside/db';
import { and, eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { CalendarView } from '@/components/calendar/CalendarView';
import type { CalendarAppointment } from '@/components/calendar/helpers';
import { requireUser } from '@/lib/actions/auth';
import {
  buildHref,
  type CalendarParams,
  currentView,
  parseCalendarView,
  presentViewParams,
  todayKey,
} from '@/lib/calendar';

export const dynamic = 'force-dynamic';

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();

  const businessRows = await db
    .select()
    .from(businesses)
    .where(eq(businesses.ownerId, user.id))
    .limit(1);
  const business = businessRows[0];

  if (!business) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-zinc-600 dark:text-zinc-400">No business found for this account.</p>
        </div>
      </div>
    );
  }

  // URL contract: exactly one of ?month | ?week | ?day | ?year.
  const sp = await searchParams;
  const params: CalendarParams = {
    month: first(sp.month),
    year: first(sp.year),
    day: first(sp.day),
    week: first(sp.week),
  };
  const present = presentViewParams(params);
  const parsed = parseCalendarView(params);
  if (present.length > 1) redirect(parsed ? buildHref(parsed) : '/calendar');
  if (present.length === 1 && !parsed) redirect('/calendar');

  const timezone = business.timezone;
  const today = todayKey(timezone);
  const view = parsed ?? currentView('month', today);

  const serviceRows = await db
    .select({
      id: services.id,
      name: services.name,
      durationMinutes: services.durationMinutes,
    })
    .from(services)
    .where(and(eq(services.businessId, business.id), eq(services.isActive, true)));

  // Business-hours range for the week/day grid zoom.
  const hourRows = await db
    .select()
    .from(workingHours)
    .where(eq(workingHours.businessId, business.id));
  const hoursRange =
    hourRows.length > 0
      ? {
          openMinutes: Math.min(...hourRows.map((h) => h.openMinutes)),
          closeMinutes: Math.max(...hourRows.map((h) => h.closeMinutes)),
        }
      : null;

  const rows = await db
    .select({
      appointment: appointments,
      serviceName: services.name,
      serviceDuration: services.durationMinutes,
      servicePrice: services.priceCents,
    })
    .from(appointments)
    .innerJoin(services, eq(appointments.serviceId, services.id))
    .where(eq(appointments.businessId, business.id))
    .orderBy(appointments.startAt);

  const items: CalendarAppointment[] = rows.map((r) => ({
    id: r.appointment.id,
    serviceId: r.appointment.serviceId,
    startMs: r.appointment.startAt.getTime(),
    endMs: r.appointment.endAt.getTime(),
    status: r.appointment.status as CalendarAppointment['status'],
    customerName: r.appointment.customerName,
    customerEmail: r.appointment.customerEmail,
    serviceName: r.serviceName,
    durationMinutes: r.serviceDuration,
    priceCents: r.servicePrice,
    cancelledAtMs: r.appointment.cancelledAt?.getTime() ?? null,
  }));

  return (
    <CalendarView
      view={view}
      appointments={items}
      timezone={timezone}
      businessName={business.name}
      today={today}
      services={serviceRows}
      intervalMinutes={business.bookingIntervalMinutes}
      isDefaultView={parsed === null}
      hoursRange={hoursRange}
    />
  );
}
