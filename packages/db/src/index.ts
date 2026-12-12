/**
 * Database access for every Bookwise app.
 *
 * - `schema` — the Drizzle table definitions (mirrors migrations/)
 * - `client` — the shared pg pool + drizzle instance
 *
 * Migrations and seeds live in `migrations/` and `scripts/` and are run via
 * `pnpm db:migrate` / `pnpm db:seed` from the repo root.
 */

export * from './client';
export * from './schema';
