'use server';

import { clockToMinutes } from '@voidnside/availability';
import {
  cancelAsOwner,
  createBooking,
  reinstateAsOwner,
  rescheduleAsOwner,
} from '@voidnside/booking';
import { businesses, db, scheduleExceptions, services, workingHours } from '@voidnside/db';
import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/actions/auth';
import {
  exceptionSchema,
  ownerCreateSchema,
  rescheduleSchema,
  serviceSchema,
  settingsSchema,
  workingHoursSchema,
} from '@/lib/validation';

export interface OwnerFormState {
  error?: string;
  ok?: boolean;
  message?: string;
}

/** Load the owner's business or redirect (each owner has exactly one in the MVP). */
async function requireBusiness() {
  const user = await requireUser();
  const rows = await db.select().from(businesses).where(eq(businesses.ownerId, user.id)).limit(1);
  if (rows.length === 0) redirect('/signup');
  return { user, business: rows[0] };
}

function firstError(state: {
  success: boolean;
  error?: { issues: { message: string }[] };
}): string {
  return state.success ? 'Invalid input' : (state.error?.issues[0]?.message ?? 'Invalid input');
}

// ---------------------------------------------------------------------------
// Services
// ---------------------------------------------------------------------------

export async function saveService(
  _prev: OwnerFormState,
  formData: FormData,
): Promise<OwnerFormState> {
  const { business } = await requireBusiness();

  const serviceId = String(formData.get('id') ?? '');
  const raw = {
    name: formData.get('name'),
    description: formData.get('description') ?? '',
    durationMinutes: formData.get('durationMinutes'),
    priceCents: formData.get('priceCents') ?? '',
    isActive: formData.get('isActive') === 'on',
  };

  const parsed = serviceSchema.safeParse(raw);
  if (!parsed.success) return { error: firstError(parsed) };
  const data = parsed.data;

  if (serviceId) {
    // Update — scope to this business.
    const updated = await db
      .update(services)
      .set({
        name: data.name,
        description: data.description,
        durationMinutes: data.durationMinutes,
        priceCents: data.priceCents,
        isActive: data.isActive,
      })
      .where(and(eq(services.id, serviceId), eq(services.businessId, business.id)))
      .returning({ id: services.id });
    if (updated.length === 0) return { error: 'Service not found.' };
  } else {
    await db.insert(services).values({
      businessId: business.id,
      name: data.name,
      description: data.description,
      durationMinutes: data.durationMinutes,
      priceCents: data.priceCents,
      isActive: data.isActive,
    });
  }

  revalidatePath('/business');
  revalidatePath('/b/[slug]', 'page');
  return { ok: true, message: 'Service saved.' };
}

export async function deleteService(
  _prev: OwnerFormState,
  formData: FormData,
): Promise<OwnerFormState> {
  const { business } = await requireBusiness();
  const serviceId = String(formData.get('id') ?? '');

  const existing = await db
    .select({ id: services.id })
    .from(services)
    .where(and(eq(services.id, serviceId), eq(services.businessId, business.id)))
    .limit(1);
  if (existing.length === 0) return { error: 'Service not found.' };

  try {
    await db.delete(services).where(eq(services.id, serviceId));
  } catch {
    // FK RESTRICT: appointments reference the service.
    return { error: 'This service has appointments and cannot be deleted. Deactivate it instead.' };
  }

  revalidatePath('/business');
  revalidatePath('/b/[slug]', 'page');
  return { ok: true, message: 'Service deleted.' };
}

// ---------------------------------------------------------------------------
// Working hours
// ---------------------------------------------------------------------------

export async function saveWorkingHours(
  _prev: OwnerFormState,
  formData: FormData,
): Promise<OwnerFormState> {
  const { business } = await requireBusiness();

  const rows: unknown[] = [];
  for (let weekday = 0; weekday < 7; weekday++) {
    const closed = formData.get(`closed_${weekday}`) === 'on';
    if (closed) {
      rows.push({ weekday, closed: true as const });
    } else {
      rows.push({
        weekday,
        closed: false as const,
        open: String(formData.get(`open_${weekday}`) ?? ''),
        close: String(formData.get(`close_${weekday}`) ?? ''),
      });
    }
  }

  const parsed = workingHoursSchema.safeParse(rows);
  if (!parsed.success) return { error: firstError(parsed) };

  // Replace-all within a transaction keeps it simple and consistent.
  await db.transaction(async (tx) => {
    await tx.delete(workingHours).where(eq(workingHours.businessId, business.id));
    const inserts = parsed.data
      .filter((r) => r.closed === false)
      .map((r) => ({
        businessId: business.id,
        weekday: r.weekday,
        openMinutes: clockToMinutes(r.open)!,
        closeMinutes: clockToMinutes(r.close)!,
      }));
    if (inserts.length > 0) await tx.insert(workingHours).values(inserts);
  });

  revalidatePath('/business');
  revalidatePath('/b/[slug]', 'page');
  return { ok: true, message: 'Hours saved.' };
}

// ---------------------------------------------------------------------------
// Schedule exceptions (closures / time off)
// ---------------------------------------------------------------------------

export async function addException(
  _prev: OwnerFormState,
  formData: FormData,
): Promise<OwnerFormState> {
  const { business } = await requireBusiness();

  const rawStart = String(formData.get('start') ?? '');
  const rawEnd = String(formData.get('end') ?? '');
  const parsed = exceptionSchema.safeParse({
    date: formData.get('date'),
    endDate: String(formData.get('endDate') ?? ''),
    start: rawStart,
    end: rawEnd,
  });
  if (!parsed.success) return { error: firstError(parsed) };
  const { date, endDate, start, end } = parsed.data;

  if ((start === '') !== (end === '')) {
    return { error: 'Provide both a start and end time, or neither for a full-day closure.' };
  }

  const startMinutes = start === '' ? null : clockToMinutes(start);
  const endMinutes = end === '' ? null : clockToMinutes(end);
  if ((startMinutes === null) !== (endMinutes === null)) {
    return { error: 'Invalid time range.' };
  }
  if (startMinutes !== null && endMinutes !== null && endMinutes <= startMinutes) {
    return { error: 'End time must be after start time.' };
  }

  // Expand a date range into one full-day row per day (cap: a year).
  const dates: string[] = [date];
  if (endDate !== '') {
    const from = new Date(`${date}T00:00:00Z`);
    const to = new Date(`${endDate}T00:00:00Z`);
    const days = Math.round((to.getTime() - from.getTime()) / 86_400_000);
    if (days > 365) return { error: 'Range too long — block at most one year at a time.' };
    for (let i = 1; i <= days; i++) {
      dates.push(new Date(from.getTime() + i * 86_400_000).toISOString().slice(0, 10));
    }
  }

  await db.insert(scheduleExceptions).values(
    dates.map((d) => ({
      businessId: business.id,
      date: d,
      startMinutes: endDate === '' ? startMinutes : null,
      endMinutes: endDate === '' ? endMinutes : null,
    })),
  );

  revalidatePath('/business');
  revalidatePath('/b/[slug]', 'page');
  return { ok: true, message: 'Time blocked.' };
}

export async function removeException(
  _prev: OwnerFormState,
  formData: FormData,
): Promise<OwnerFormState> {
  const { business } = await requireBusiness();
  const id = String(formData.get('id') ?? '');
  await db
    .delete(scheduleExceptions)
    .where(and(eq(scheduleExceptions.id, id), eq(scheduleExceptions.businessId, business.id)));
  revalidatePath('/business');
  revalidatePath('/b/[slug]', 'page');
  return { ok: true, message: 'Closure removed.' };
}

// ---------------------------------------------------------------------------
// Appointments (owner view + cancel)
// ---------------------------------------------------------------------------

export async function ownerCancelAppointment(
  _prev: OwnerFormState,
  formData: FormData,
): Promise<OwnerFormState> {
  const { user } = await requireBusiness();
  const id = String(formData.get('id') ?? '');
  const result = await cancelAsOwner(id, user.id);
  if (!result.ok) {
    return {
      error: result.error === 'not-found' ? 'Appointment not found.' : 'Already cancelled.',
    };
  }
  revalidatePath('/calendar');
  return { ok: true, message: 'Appointment cancelled.' };
}

// ---------------------------------------------------------------------------
// Appointments (owner create / move / reinstate)
// ---------------------------------------------------------------------------

const SLOT_ERRORS: Record<string, string> = {
  'invalid-slot': 'That time is not available. Please pick another slot.',
  conflict: 'That time was just booked by someone else. Please pick another slot.',
  'not-found': 'Service not found.',
};

/** Owner books an appointment for a customer (walk-in / phone booking). */
export async function ownerCreateAppointment(
  _prev: OwnerFormState,
  formData: FormData,
): Promise<OwnerFormState> {
  const { business } = await requireBusiness();

  const parsed = ownerCreateSchema.safeParse({
    serviceId: formData.get('serviceId'),
    startMs: formData.get('startMs'),
    customerName: formData.get('customerName'),
    customerEmail: formData.get('customerEmail'),
  });
  if (!parsed.success) return { error: firstError(parsed) };

  const result = await createBooking({ businessId: business.id, ...parsed.data });
  if (!result.ok) return { error: SLOT_ERRORS[result.error] ?? 'Could not book that time.' };

  revalidatePath('/calendar');
  return { ok: true, message: 'Appointment booked.' };
}

/** Owner moves a confirmed appointment to a new time. */
export async function ownerRescheduleAppointment(
  _prev: OwnerFormState,
  formData: FormData,
): Promise<OwnerFormState> {
  const { user } = await requireBusiness();

  const parsed = rescheduleSchema.safeParse({
    id: formData.get('id'),
    startMs: formData.get('startMs'),
  });
  if (!parsed.success) return { error: firstError(parsed) };

  const result = await rescheduleAsOwner(parsed.data.id, user.id, parsed.data.startMs);
  if (!result.ok) {
    const messages: Record<string, string> = {
      'not-found': 'Appointment not found.',
      'already-cancelled': 'This appointment is cancelled — reinstate it first.',
      'invalid-slot': 'That time is not available. Please pick another slot.',
      conflict: 'That time is already booked.',
    };
    return { error: messages[result.error] };
  }

  revalidatePath('/calendar');
  return { ok: true, message: 'Appointment rescheduled.' };
}

/** Owner undoes a cancellation, if the original slot is free again. */
export async function ownerReinstateAppointment(
  _prev: OwnerFormState,
  formData: FormData,
): Promise<OwnerFormState> {
  const { user } = await requireBusiness();
  const id = String(formData.get('id') ?? '');

  const result = await reinstateAsOwner(id, user.id);
  if (!result.ok) {
    const messages: Record<string, string> = {
      'not-found': 'Appointment not found.',
      'already-confirmed': 'This appointment is already confirmed.',
      'slot-taken': 'That slot is no longer available — someone else booked it.',
    };
    return { error: messages[result.error] };
  }

  revalidatePath('/calendar');
  return { ok: true, message: 'Appointment reinstated.' };
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export async function saveSettings(
  _prev: OwnerFormState,
  formData: FormData,
): Promise<OwnerFormState> {
  const { business } = await requireBusiness();

  const parsed = settingsSchema.safeParse({
    name: formData.get('name'),
    timezone: formData.get('timezone'),
    bookingIntervalMinutes: formData.get('bookingIntervalMinutes'),
    leadTimeMinutes: formData.get('leadTimeMinutes'),
    horizonDays: formData.get('horizonDays'),
  });
  if (!parsed.success) return { error: firstError(parsed) };

  await db
    .update(businesses)
    .set({
      name: parsed.data.name,
      timezone: parsed.data.timezone,
      bookingIntervalMinutes: parsed.data.bookingIntervalMinutes,
      leadTimeMinutes: parsed.data.leadTimeMinutes,
      horizonDays: parsed.data.horizonDays,
    })
    .where(eq(businesses.id, business.id));

  revalidatePath('/business');
  revalidatePath('/b/[slug]', 'page');
  return { ok: true, message: 'Details saved.' };
}
