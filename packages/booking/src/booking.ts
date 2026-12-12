import { createHash, randomBytes } from 'node:crypto';
import {
  type BusinessSchedule,
  getAvailableStarts,
  localDateStr,
  type ScheduleException,
  type WorkingHours,
} from '@voidnside/availability';
import {
  appointments,
  businesses,
  db,
  scheduleExceptions,
  services,
  workingHours,
} from '@voidnside/db';
import { and, eq, ne } from 'drizzle-orm';

// ---------------------------------------------------------------------------
// Cancellation rules
// ---------------------------------------------------------------------------

/** Customers may cancel up to 2 hours before the appointment starts. */
export const CUSTOMER_CANCELLATION_CUTOFF_MS = 2 * 60 * 60 * 1000;

export function customerCanCancel(startAt: Date, now: number): boolean {
  return startAt.getTime() - now >= CUSTOMER_CANCELLATION_CUTOFF_MS;
}

/** Owners can cancel at any time. */
export function ownerCanCancel(): boolean {
  return true;
}

// ---------------------------------------------------------------------------
// Schedule loading
// ---------------------------------------------------------------------------

export async function loadSchedule(
  businessId: string,
  excludeAppointmentId?: string,
): Promise<{ business: typeof businesses.$inferSelect; schedule: BusinessSchedule } | null> {
  const businessRows = await db
    .select()
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .limit(1);
  if (businessRows.length === 0) return null;
  const business = businessRows[0];

  const hoursRows = await db
    .select()
    .from(workingHours)
    .where(eq(workingHours.businessId, businessId));
  const exceptionRows = await db
    .select()
    .from(scheduleExceptions)
    .where(eq(scheduleExceptions.businessId, businessId));

  // Busy = confirmed appointments for this business (optionally ignoring one,
  // so an appointment can be reinstated or moved without blocking itself).
  const busyRows = await db
    .select({ start: appointments.startAt, end: appointments.endAt })
    .from(appointments)
    .where(
      excludeAppointmentId
        ? and(
            eq(appointments.businessId, businessId),
            eq(appointments.status, 'confirmed'),
            ne(appointments.id, excludeAppointmentId),
          )
        : and(eq(appointments.businessId, businessId), eq(appointments.status, 'confirmed')),
    );

  const workingHoursList: WorkingHours[] = hoursRows.map((h) => ({
    weekday: h.weekday,
    openMinutes: h.openMinutes,
    closeMinutes: h.closeMinutes,
  }));

  const exceptions: ScheduleException[] = exceptionRows.map((e) => ({
    date: e.date,
    startMinutes: e.startMinutes,
    endMinutes: e.endMinutes,
  }));

  const schedule: BusinessSchedule = {
    timezone: business.timezone,
    intervalMinutes: business.bookingIntervalMinutes,
    leadTimeMinutes: business.leadTimeMinutes,
    horizonDays: business.horizonDays,
    workingHours: workingHoursList,
    exceptions,
    busy: busyRows.map((b) => ({ start: b.start.getTime(), end: b.end.getTime() })),
  };

  return { business, schedule };
}

// ---------------------------------------------------------------------------
// Booking creation
// ---------------------------------------------------------------------------

export type BookingResult =
  | { ok: true; token: string; appointmentId: string }
  | { ok: false; error: 'invalid-slot' | 'conflict' | 'not-found' };

function sha256(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}

/**
 * Create a booking after re-validating availability on the server.
 *
 * Race safety: two concurrent requests can both pass the availability check,
 * but the GiST exclusion constraint (`appointments_no_overlap`) makes the
 * second INSERT fail with an exclusion violation, which we surface as
 * `conflict`.
 */
export async function createBooking(params: {
  businessId: string;
  serviceId: string;
  startMs: number;
  customerName: string;
  customerEmail: string;
}): Promise<BookingResult> {
  const { businessId, serviceId, startMs, customerName, customerEmail } = params;

  const serviceRows = await db
    .select()
    .from(services)
    .where(
      and(
        eq(services.id, serviceId),
        eq(services.businessId, businessId),
        eq(services.isActive, true),
      ),
    )
    .limit(1);
  if (serviceRows.length === 0) return { ok: false, error: 'not-found' };
  const service = serviceRows[0];

  const loaded = await loadSchedule(businessId);
  if (!loaded) return { ok: false, error: 'not-found' };
  const { schedule } = loaded;

  // Determine the local date of the requested start in the business timezone.
  const dateStr = localDateStr(startMs, schedule.timezone);

  const now = Date.now();
  const available = getAvailableStarts(schedule, dateStr, service.durationMinutes, now);
  if (!available.includes(startMs)) {
    return { ok: false, error: 'invalid-slot' };
  }

  const token = randomBytes(32).toString('base64url');
  const endMs = startMs + service.durationMinutes * 60_000;

  try {
    const inserted = await db
      .insert(appointments)
      .values({
        businessId,
        serviceId,
        customerName,
        customerEmail,
        cancelTokenHash: sha256(token),
        startAt: new Date(startMs),
        endAt: new Date(endMs),
      })
      .returning({ id: appointments.id });
    return { ok: true, token, appointmentId: inserted[0].id };
  } catch (err) {
    // 23P01 = exclusion_violation (the no-overlap constraint)
    const code = (err as { code?: string }).code;
    if (code === '23P01') return { ok: false, error: 'conflict' };
    if (code === '23505') return { ok: false, error: 'conflict' }; // defensive: unique token
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Cancellation
// ---------------------------------------------------------------------------

export type CancelResult =
  | { ok: true; appointment: typeof appointments.$inferSelect }
  | { ok: false; error: 'not-found' | 'too-late' | 'already-cancelled' };

/** Cancel via the customer's private token link. */
export async function cancelByToken(token: string, now = Date.now()): Promise<CancelResult> {
  const rows = await db
    .select()
    .from(appointments)
    .where(eq(appointments.cancelTokenHash, sha256(token)))
    .limit(1);
  if (rows.length === 0) return { ok: false, error: 'not-found' };
  const appt = rows[0];

  if (appt.status === 'cancelled') return { ok: false, error: 'already-cancelled' };
  if (!customerCanCancel(appt.startAt, now)) return { ok: false, error: 'too-late' };

  const updated = await db
    .update(appointments)
    .set({ status: 'cancelled', cancelledAt: new Date(now) })
    .where(and(eq(appointments.id, appt.id), eq(appointments.status, 'confirmed')))
    .returning();
  if (updated.length === 0) return { ok: false, error: 'already-cancelled' };
  return { ok: true, appointment: updated[0] };
}

/** Owner cancels one of their business's appointments (any time). */
export async function cancelAsOwner(
  appointmentId: string,
  ownerId: string,
  now = Date.now(),
): Promise<CancelResult> {
  const rows = await db
    .select({ appt: appointments })
    .from(appointments)
    .innerJoin(businesses, eq(appointments.businessId, businesses.id))
    .where(and(eq(appointments.id, appointmentId), eq(businesses.ownerId, ownerId)))
    .limit(1);
  if (rows.length === 0) return { ok: false, error: 'not-found' };
  const appt = rows[0].appt;

  if (appt.status === 'cancelled') return { ok: false, error: 'already-cancelled' };

  const updated = await db
    .update(appointments)
    .set({ status: 'cancelled', cancelledAt: new Date(now) })
    .where(and(eq(appointments.id, appt.id), eq(appointments.status, 'confirmed')))
    .returning();
  if (updated.length === 0) return { ok: false, error: 'already-cancelled' };
  return { ok: true, appointment: updated[0] };
}

export type ReinstateResult =
  | { ok: true; appointment: typeof appointments.$inferSelect }
  | { ok: false; error: 'not-found' | 'already-confirmed' | 'slot-taken' };

/**
 * Owner undoes a cancellation. The original slot must be free again —
 * otherwise someone else may have booked it in the meantime.
 */
export async function reinstateAsOwner(
  appointmentId: string,
  ownerId: string,
): Promise<ReinstateResult> {
  const rows = await db
    .select({ appt: appointments })
    .from(appointments)
    .innerJoin(businesses, eq(appointments.businessId, businesses.id))
    .where(and(eq(appointments.id, appointmentId), eq(businesses.ownerId, ownerId)))
    .limit(1);
  if (rows.length === 0) return { ok: false, error: 'not-found' };
  const appt = rows[0].appt;
  if (appt.status === 'confirmed') return { ok: false, error: 'already-confirmed' };

  const serviceRows = await db
    .select()
    .from(services)
    .where(eq(services.id, appt.serviceId))
    .limit(1);
  if (serviceRows.length === 0) return { ok: false, error: 'slot-taken' };

  // Re-validate the original slot with this appointment excluded from busy.
  const loaded = await loadSchedule(appt.businessId, appt.id);
  if (!loaded) return { ok: false, error: 'slot-taken' };
  const dateStr = localDateStr(appt.startAt.getTime(), loaded.schedule.timezone);
  const starts = getAvailableStarts(
    loaded.schedule,
    dateStr,
    serviceRows[0].durationMinutes,
    Date.now(),
  );
  if (!starts.includes(appt.startAt.getTime())) return { ok: false, error: 'slot-taken' };

  const updated = await db
    .update(appointments)
    .set({ status: 'confirmed', cancelledAt: null })
    .where(and(eq(appointments.id, appt.id), eq(appointments.status, 'cancelled')))
    .returning();
  if (updated.length === 0) return { ok: false, error: 'already-confirmed' };
  return { ok: true, appointment: updated[0] };
}

export type RescheduleResult =
  | { ok: true; appointment: typeof appointments.$inferSelect }
  | { ok: false; error: 'not-found' | 'already-cancelled' | 'invalid-slot' | 'conflict' };

/**
 * Owner moves a confirmed appointment to a new start time. The new slot is
 * re-validated server-side (this appointment excluded from its own busy set),
 * and the database exclusion constraint still blocks any overlap.
 */
export async function rescheduleAsOwner(
  appointmentId: string,
  ownerId: string,
  startMs: number,
): Promise<RescheduleResult> {
  const rows = await db
    .select({ appt: appointments })
    .from(appointments)
    .innerJoin(businesses, eq(appointments.businessId, businesses.id))
    .where(and(eq(appointments.id, appointmentId), eq(businesses.ownerId, ownerId)))
    .limit(1);
  if (rows.length === 0) return { ok: false, error: 'not-found' };
  const appt = rows[0].appt;
  if (appt.status !== 'confirmed') return { ok: false, error: 'already-cancelled' };

  const serviceRows = await db
    .select()
    .from(services)
    .where(eq(services.id, appt.serviceId))
    .limit(1);
  if (serviceRows.length === 0) return { ok: false, error: 'invalid-slot' };

  const loaded = await loadSchedule(appt.businessId, appt.id);
  if (!loaded) return { ok: false, error: 'not-found' };

  const dateStr = localDateStr(startMs, loaded.schedule.timezone);
  const starts = getAvailableStarts(
    loaded.schedule,
    dateStr,
    serviceRows[0].durationMinutes,
    Date.now(),
  );
  if (!starts.includes(startMs)) {
    return { ok: false, error: starts.length === 0 ? 'invalid-slot' : 'conflict' };
  }

  const endMs = startMs + serviceRows[0].durationMinutes * 60_000;
  try {
    const updated = await db
      .update(appointments)
      .set({ startAt: new Date(startMs), endAt: new Date(endMs) })
      .where(and(eq(appointments.id, appt.id), eq(appointments.status, 'confirmed')))
      .returning();
    if (updated.length === 0) return { ok: false, error: 'already-cancelled' };
    return { ok: true, appointment: updated[0] };
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === '23P01' || code === '23505') return { ok: false, error: 'conflict' };
    throw err;
  }
}
