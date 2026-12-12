import { describe, expect, it } from 'vitest';
import { CUSTOMER_CANCELLATION_CUTOFF_MS, customerCanCancel, ownerCanCancel } from '../booking';

describe('customerCanCancel', () => {
  const startMs = Date.UTC(2026, 11, 7, 18, 0, 0); // 2026-12-07 18:00 UTC
  const start = new Date(startMs);

  it('uses a 2-hour cutoff', () => {
    expect(CUSTOMER_CANCELLATION_CUTOFF_MS).toBe(2 * 60 * 60 * 1000);
  });

  it('allows cancellation exactly 2 hours before the start', () => {
    expect(customerCanCancel(start, startMs - CUSTOMER_CANCELLATION_CUTOFF_MS)).toBe(true);
  });

  it('refuses cancellation 1 ms inside the cutoff', () => {
    expect(customerCanCancel(start, startMs - CUSTOMER_CANCELLATION_CUTOFF_MS + 1)).toBe(false);
  });

  it('allows cancellation well before the cutoff', () => {
    expect(customerCanCancel(start, startMs - 24 * 60 * 60 * 1000)).toBe(true);
  });

  it('refuses cancellation once the appointment is in the past', () => {
    expect(customerCanCancel(start, startMs + 1)).toBe(false);
    expect(customerCanCancel(start, startMs + 24 * 60 * 60 * 1000)).toBe(false);
  });
});

describe('ownerCanCancel', () => {
  it('always allows the owner to cancel, at any time', () => {
    expect(ownerCanCancel()).toBe(true);
    expect(ownerCanCancel()).toBe(ownerCanCancel()); // deterministic
  });
});
