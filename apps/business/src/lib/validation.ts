import {
  changePasswordSchema,
  dateStrSchema,
  emailSchema,
  ownerCreateSchema,
  profileSchema,
  rescheduleSchema,
} from '@voidnside/booking';
import { z } from 'zod';

export {
  changePasswordSchema,
  dateStrSchema,
  emailSchema,
  ownerCreateSchema,
  profileSchema,
  rescheduleSchema,
};

export const passwordSchema = z.string().min(8, 'Password must be at least 8 characters').max(200);

export const signupSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  email: emailSchema,
  password: passwordSchema,
  businessName: z.string().trim().min(1, 'Business name is required').max(100),
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .refine((tz) => isValidTimeZone(tz), 'Unknown timezone'),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

export const serviceSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  description: z.string().trim().max(500),
  durationMinutes: z.coerce
    .number()
    .int()
    .min(5, 'Minimum 5 minutes')
    .max(1440, 'Maximum 1440 minutes'),
  priceCents: z
    .union([z.literal(''), z.coerce.number().min(0).max(1_000_000)])
    .transform((v) => (v === '' ? null : Math.round(v * 100))),
  isActive: z.boolean(),
});

/** Weekly hours: 7 entries, each either "closed" or open/close "HH:MM". */
export const workingHoursSchema = z
  .array(
    z.union([
      z.object({ weekday: z.coerce.number().int().min(0).max(6), closed: z.literal(true) }),
      z.object({
        weekday: z.coerce.number().int().min(0).max(6),
        closed: z.literal(false),
        open: z.string().regex(/^\d{2}:\d{2}$/),
        close: z.string().regex(/^\d{2}:\d{2}$/),
      }),
    ]),
  )
  .length(7)
  .superRefine((rows, ctx) => {
    const seen = new Set<number>();
    for (const row of rows) {
      if (seen.has(row.weekday)) {
        ctx.addIssue({ code: 'custom', message: 'Duplicate weekday' });
      }
      seen.add(row.weekday);
      if (row.closed === false) {
        const toMin = (t: string) => {
          const [h, m] = t.split(':').map(Number);
          return h * 60 + m;
        };
        if (toMin(row.close) <= toMin(row.open)) {
          ctx.addIssue({ code: 'custom', message: 'Close must be after open' });
        }
      }
    }
  });

export const exceptionSchema = z
  .object({
    date: dateStrSchema,
    endDate: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
    start: z.union([z.literal(''), z.string().regex(/^\d{2}:\d{2}$/)]),
    end: z.union([z.literal(''), z.string().regex(/^\d{2}:\d{2}$/)]),
  })
  .superRefine((v, ctx) => {
    if (v.endDate !== '' && v.endDate < v.date) {
      ctx.addIssue({ code: 'custom', message: 'End date must be on or after the start date' });
    }
    if (v.endDate !== '' && (v.start !== '' || v.end !== '')) {
      ctx.addIssue({
        code: 'custom',
        message: 'Date ranges must be full-day closures (leave From/To empty)',
      });
    }
  });

export const settingsSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  timezone: z.string().trim().min(1).max(64).refine(isValidTimeZone, 'Unknown timezone'),
  bookingIntervalMinutes: z.coerce.number().int().min(5).max(480),
  leadTimeMinutes: z.coerce.number().int().min(0).max(10080),
  horizonDays: z.coerce.number().int().min(1).max(365),
});

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
