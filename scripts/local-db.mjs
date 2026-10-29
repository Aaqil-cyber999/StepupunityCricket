// ---------------------------------------------------------------------------
// Project-local PostgreSQL for development.
//
// The repository's normal dev database is the docker compose service (see
// `npm run db:up`). This script is the no-Docker fallback: it downloads/uses
// the bundled PostgreSQL binaries, keeps its data under .local/postgres and
// listens on port 5433. Run it in its own terminal with `npm run db:local`.
// ---------------------------------------------------------------------------

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import EmbeddedPostgres from "embedded-postgres";

// PostgreSQL refuses to run from an elevated (Administrator) shell on Windows.
if (process.platform === "win32") {
  let elevated = false;
  try {
    execFileSync("net", ["session"], { stdio: "ignore" });
    elevated = true;
  } catch {
    elevated = false;
  }
  if (elevated) {
    console.error(
      "[db:local] PostgreSQL cannot run as Administrator on Windows.\n" +
        "           Open a normal (non-elevated) terminal and run `npm run db:local` there.",
    );
    process.exit(1);
  }
}

const databaseDir = resolve(".local/postgres");
const port = Number(process.env.LOCAL_DB_PORT ?? 5433);
const user = process.env.LOCAL_DB_USER ?? "stepup";
const password = process.env.LOCAL_DB_PASSWORD ?? "stepup";

mkdirSync(resolve(".local"), { recursive: true });

const postgres = new EmbeddedPostgres({
  databaseDir,
  port,
  user,
  password,
  persistent: true,
  // The repository lives under OneDrive/on a Windows FAT-ish locale; make sure
  // the cluster is UTF-8 so player names in any script round-trip correctly.
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
});

const isNewCluster = !existsSync(resolve(databaseDir, "PG_VERSION"));

if (isNewCluster) {
  console.log("[db:local] initialising a new PostgreSQL cluster...");
  await postgres.initialise();
}

await postgres.start();
console.log(`[db:local] PostgreSQL is listening on localhost:${port}`);

for (const name of ["stepup", "stepup_test"]) {
  try {
    await postgres.createDatabase(name);
    console.log(`[db:local] created database "${name}"`);
  } catch {
    // Already exists: keep the existing data.
  }
}

console.log("[db:local] ready - press Ctrl+C to stop.");

async function shutdown(signal) {
  console.log(`[db:local] received ${signal}, stopping...`);
  try {
    await postgres.stop();
  } finally {
    process.exit(0);
  }
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

// Keep the process (and therefore the server) alive until a signal arrives.
await new Promise(() => {});
