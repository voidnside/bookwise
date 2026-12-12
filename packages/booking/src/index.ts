/**
 * The booking domain shared by the customer app (book, cancel via token) and
 * the business app (owner cancels, "now" for dashboard rendering).
 *
 * Pure scheduling math lives in `@voidnside/availability`; this module adds
 * persistence and the rules around it. No Next.js imports — the server
 * actions that call into it live in each app.
 */

export * from './booking';
export * from './clock';
export * from './validation';
