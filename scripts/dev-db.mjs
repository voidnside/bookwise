// Embedded PostgreSQL for local development — no system install, no Docker.
// Run: pnpm db:dev   (keep it running; Ctrl-C stops it)
//
// Mirrors the setup used by @ecom: real PostgreSQL binaries ship inside the
// @embedded-postgres/linux-x64 package, so `pnpm install` is all it takes.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import EmbeddedPostgres from "embedded-postgres";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const databaseDir = path.join(root, ".data", "postgres");
const port = Number(process.env.PG_PORT ?? 5433);
const user = "postgres";
const password = "bookwise";
const database = "bookwise";

const pg = new EmbeddedPostgres({
  databaseDir,
  user,
  password,
  port,
  persistent: true,
  autoRehydrateSymlinks: true,
  // The .env.local files use a passwordless URL (postgres://postgres@…),
  // exactly as the README documents — trust keeps them working unchanged.
  authMethod: "trust",
});

if (!fs.existsSync(databaseDir)) {
  await pg.initialise();
}

await pg.start();

const client = pg.getPgClient();
await client.connect();
try {
  const existing = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [
    database,
  ]);
  if (existing.rowCount === 0) {
    await pg.createDatabase(database);
  }
} finally {
  await client.end();
}

console.log(
  `Embedded PostgreSQL ready: postgresql://${user}@127.0.0.1:${port}/${database}`,
);

const shutdown = async () => {
  try {
    await pg.stop();
  } catch {
    // ignore shutdown races
  }
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
