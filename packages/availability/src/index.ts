/**
 * Pure scheduling domain — wall-clock/timezone conversions and the
 * availability engine that computes bookable slots.
 *
 * Nothing here touches the database, the network, or the DOM: every function
 * is deterministic and unit-tested in `src/__tests__/`.
 */

export * from './availability';
export * from './timezone';
