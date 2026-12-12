'use server';

import { bookingSchema, cancelByToken, createBooking } from '@voidnside/booking';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export interface BookingFormState {
  error?: string;
}

/** Guest booking — no account required. */
export async function bookAppointment(
  _prev: BookingFormState,
  formData: FormData,
): Promise<BookingFormState> {
  const parsed = bookingSchema.safeParse({
    serviceId: formData.get('serviceId'),
    date: formData.get('date'),
    startMs: formData.get('startMs'),
    customerName: formData.get('customerName'),
    customerEmail: formData.get('customerEmail'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }
  const input = parsed.data;

  const result = await createBooking({
    businessId: String(formData.get('businessId')),
    serviceId: input.serviceId,
    startMs: input.startMs,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
  });

  if (!result.ok) {
    const messages: Record<string, string> = {
      'invalid-slot': 'That time is no longer available. Please pick another slot.',
      conflict: 'That time was just booked by someone else. Please pick another slot.',
      'not-found': 'Service not found.',
    };
    return { error: messages[result.error] };
  }

  revalidatePath('/b/[slug]', 'page');
  redirect(`/booking/${result.token}`);
}

export interface CancelFormState {
  error?: string;
  done?: boolean;
}

/** Customer cancellation via private token link. */
export async function cancelAppointment(
  _prev: CancelFormState,
  formData: FormData,
): Promise<CancelFormState> {
  const token = String(formData.get('token') ?? '');
  if (!/^[A-Za-z0-9_-]{16,}$/.test(token)) {
    return { error: 'Invalid cancellation link.' };
  }

  const result = await cancelByToken(token);
  if (!result.ok) {
    const messages: Record<string, string> = {
      'not-found': 'This booking could not be found.',
      'too-late':
        'This appointment is too close to its start time to cancel online. Please contact the business.',
      'already-cancelled': 'This appointment is already cancelled.',
    };
    return { error: messages[result.error] };
  }

  revalidatePath('/b/[slug]', 'page');
  return { done: true };
}
