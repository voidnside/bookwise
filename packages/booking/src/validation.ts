import { z } from 'zod';

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(254)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address');

/** yyyy-mm-dd with a real calendar date. */
export const dateStrSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const [y, m, d] = s.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, 'Invalid date');

/** Slot start as a Unix epoch ms string (validated against availability later). */
export const startMsSchema = z.coerce
  .number()
  .int()
  .positive()
  .refine((n) => n < 4102444800000, 'Invalid time'); // year 2100

/** The guest booking form: a service slot plus the customer's name and email. */
export const bookingSchema = z.object({
  serviceId: z.uuid(),
  date: dateStrSchema,
  startMs: startMsSchema,
  customerName: z.string().trim().min(1, 'Name is required').max(100),
  customerEmail: emailSchema,
});

/** Owner creates an appointment for a customer (slot re-checked server-side). */
export const ownerCreateSchema = z.object({
  serviceId: z.uuid(),
  startMs: startMsSchema,
  customerName: z.string().trim().min(1, 'Name is required').max(100),
  customerEmail: emailSchema,
});

/** Owner moves a confirmed appointment to a new start. */
export const rescheduleSchema = z.object({
  id: z.uuid(),
  startMs: startMsSchema,
});

/** Change password: current + new (new follows the signup rules). */
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(100),
});

/** Owner edits their own profile. */
export const profileSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  email: emailSchema,
});
