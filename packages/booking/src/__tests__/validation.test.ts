import { describe, expect, it } from 'vitest';
import { bookingSchema, dateStrSchema, emailSchema, startMsSchema } from '../validation';

describe('emailSchema', () => {
  it('accepts a normal address and normalises it', () => {
    expect(emailSchema.parse('  User@Example.COM ')).toBe('user@example.com');
  });

  it('rejects addresses without a domain part', () => {
    expect(emailSchema.safeParse('nope').success).toBe(false);
    expect(emailSchema.safeParse('a@b').success).toBe(false); // no TLD dot
    expect(emailSchema.safeParse('a b@c.com').success).toBe(false); // space
    expect(emailSchema.safeParse('a@b .com').success).toBe(false);
    expect(emailSchema.safeParse('@example.com').success).toBe(false);
  });

  it('enforces length bounds', () => {
    expect(emailSchema.safeParse('ab@x.y').success).toBe(true);
    expect(emailSchema.safeParse(`${'a'.repeat(250)}@example.com`).success).toBe(false); // > 254
  });
});

describe('dateStrSchema', () => {
  it('accepts real calendar dates', () => {
    expect(dateStrSchema.safeParse('2026-12-05').success).toBe(true);
    expect(dateStrSchema.safeParse('2028-02-29').success).toBe(true); // leap year
  });

  it('rejects impossible calendar dates', () => {
    expect(dateStrSchema.safeParse('2026-02-30').success).toBe(false);
    expect(dateStrSchema.safeParse('2027-02-29').success).toBe(false); // not a leap year
    expect(dateStrSchema.safeParse('2026-13-01').success).toBe(false);
    expect(dateStrSchema.safeParse('2026-00-10').success).toBe(false);
    expect(dateStrSchema.safeParse('2026-04-31').success).toBe(false);
  });

  it('rejects malformed strings', () => {
    expect(dateStrSchema.safeParse('not-a-date').success).toBe(false);
    expect(dateStrSchema.safeParse('2026-1-5').success).toBe(false); // must be zero-padded
    expect(dateStrSchema.safeParse('05-12-2026').success).toBe(false);
    expect(dateStrSchema.safeParse('').success).toBe(false);
  });
});

describe('startMsSchema', () => {
  it('coerces an epoch-ms string to an integer', () => {
    expect(startMsSchema.parse('1796493600000')).toBe(1796493600000);
    expect(startMsSchema.parse(1796493600000)).toBe(1796493600000);
  });

  it('rejects non-positive or fractional values', () => {
    expect(startMsSchema.safeParse(-1).success).toBe(false);
    expect(startMsSchema.safeParse(0).success).toBe(false);
    expect(startMsSchema.safeParse(1.5).success).toBe(false);
    expect(startMsSchema.safeParse('soon').success).toBe(false);
  });

  it('rejects timestamps beyond year 2100', () => {
    expect(startMsSchema.safeParse(4102444800000).success).toBe(false); // 2100-01-01
    expect(startMsSchema.safeParse(4102444799999).success).toBe(true);
  });
});

describe('bookingSchema', () => {
  const valid = {
    serviceId: '65d0e0d6-2a4f-47bd-9b1d-1ad37678068f',
    date: '2026-12-07',
    startMs: 1796652000000,
    customerName: 'Jane Doe',
    customerEmail: 'jane@example.com',
  };

  it('accepts a complete booking form', () => {
    expect(bookingSchema.safeParse(valid).success).toBe(true);
  });

  it('trims the customer name and rejects whitespace-only names', () => {
    expect(bookingSchema.parse({ ...valid, customerName: '  Jane Doe  ' }).customerName).toBe(
      'Jane Doe',
    );
    expect(bookingSchema.safeParse({ ...valid, customerName: '   ' }).success).toBe(false);
  });

  it('rejects a missing or malformed service id', () => {
    expect(bookingSchema.safeParse({ ...valid, serviceId: '' }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...valid, serviceId: 'not-a-uuid' }).success).toBe(false);
  });

  it('rejects an invalid email', () => {
    expect(bookingSchema.safeParse({ ...valid, customerEmail: 'nope' }).success).toBe(false);
  });
});
