// ---------------------------------------------------------------------------
// Development launcher.
//
// `npm run dev` used to start only the API and the web app. If the database was
// not already running the UI still loaded, but every admin request failed with
// an opaque 5xx and the portal looked like it "could not connect to the API".
//
// This launcher checks the database from DATABASE_URL first and, for the
// project-local PostgreSQL (localhost:5433), starts the bundled server
// automatically. Then it hands over to `concurrently` for the API and web dev
// servers. The database it started is stopped again when the dev stack exits.
// ---------------------------------------------------------------------------

import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { createConnection } from "node:net";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath, URL } from "node:url";
import { config as loadEnv } from "dotenv";

// Resolve everything from the repository root so the launcher also works when
// invoked from a workspace directory.
const repoRoot = fileURLToPath(new URL("..", import.meta.url));
loadEnv({ path: resolve(repoRoot, ".env") });

const LOCAL_DB_PORT = Number(process.env.LOCAL_DB_PORT ?? 5433);
const LOCAL_DB_USER = process.env.LOCAL_DB_USER ?? "stepup";
const LOCAL_DB_PASSWORD = process.env.LOCAL_DB_PASSWORD ?? "stepup";

const databaseUrl = process.env.DATABASE_URL ?? "";

let dbHost = "localhost";
let dbPort = 5432;
let dbName = "";
try {
  const parsed = new URL(databaseUrl);
  dbHost = parsed.hostname;
  dbPort = Number(parsed.port || 5432);
  dbName = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
} catch {
  // Leave the defaults; the API will report an invalid DATABASE_URL itself.
}

const localHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const isLocalDatabase = localHosts.has(dbHost) && dbPort === LOCAL_DB_PORT;

/** True when the current Windows shell is elevated (PostgreSQL refuses to run). */
function isElevated() {
  if (process.platform !== "win32") return false;
  try {
    execFileSync("net", ["session"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

/** Resolves true when a TCP connection to host:port succeeds. */
function canConnect(host, port, timeoutMs = 800) {
  return new Promise((resolvePromise) => {
    const socket = createConnection({ host, port });
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolvePromise(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
  });
}

async function waitForDatabase(host, port, attempts = 40) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (await canConnect(host, port)) return true;
    await delay(250);
  }
  return false;
}

let postgres = null;
let startedDatabase = false;

async function ensureDatabase() {
  if (await canConnect(dbHost, dbPort)) {
    console.log(`[dev] database reachable at ${dbHost}:${dbPort}`);
    return;
  }

  if (!isLocalDatabase) {
    console.warn(
      `[dev] warning: cannot reach the database at ${dbHost}:${dbPort}.\n` +
        `[dev] the API will answer with 503 until it is available.`,
    );
    return;
  }

  if (isElevated()) {
    console.error(
      "[dev] the local PostgreSQL cannot start from an Administrator terminal.\n" +
        "[dev] open a normal (non-elevated) terminal and run `npm run dev` again.",
    );
    process.exit(1);
  }

  const { default: EmbeddedPostgres } = await import("embedded-postgres");
  // Keep the cluster outside OneDrive. Cloud-synced folders suspend file
  // handles and make PostgreSQL startup extremely slow (or hang outright).
  // Override with LOCAL_DB_DIR if you want a different location.
  const databaseDir = process.env.LOCAL_DB_DIR
    ? resolve(repoRoot, process.env.LOCAL_DB_DIR)
    : process.platform === "win32"
      ? resolve(
          process.env.LOCALAPPDATA ?? resolve(homedir(), "AppData", "Local"),
          "stepup-unity",
          "postgres",
        )
      : resolve(homedir(), ".local", "share", "stepup-unity", "postgres");
  mkdirSync(databaseDir, { recursive: true });

  console.log(`[dev] starting local PostgreSQL on localhost:${LOCAL_DB_PORT}...`);
  postgres = new EmbeddedPostgres({
    databaseDir,
    port: LOCAL_DB_PORT,
    user: LOCAL_DB_USER,
    password: LOCAL_DB_PASSWORD,
    persistent: true,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
  });

  if (!existsSync(resolve(databaseDir, "PG_VERSION"))) {
    await postgres.initialise();
  }
  await postgres.start();
  startedDatabase = true;

  const databases = new Set(["stepup", "stepup_test"]);
  if (dbName) databases.add(dbName);
  let existing = new Set();
  try {
    const client = postgres.getPgClient("postgres");
    await client.connect();
    const result = await client.query("SELECT datname FROM pg_database");
    existing = new Set(result.rows.map((row) => row.datname));
    await client.end();
  } catch {
    // If the lookup fails, fall back to trying to create each database.
  }
  for (const name of databases) {
    if (existing.has(name)) continue;
    try {
      await postgres.createDatabase(name);
    } catch {
      // Created concurrently or otherwise present: keep going.
    }
  }

  if (!(await waitForDatabase(dbHost, dbPort))) {
    console.error(`[dev] PostgreSQL started but is not accepting connections.`);
    await stopDatabase();
    process.exit(1);
  }

  console.log(`[dev] local PostgreSQL ready on localhost:${LOCAL_DB_PORT}`);
}

async function stopDatabase() {
  if (!startedDatabase || !postgres) return;
  startedDatabase = false;
  console.log("[dev] stopping local PostgreSQL...");
  try {
    await postgres.stop();
  } catch {
    // Best effort: the process is going away anyway.
  }
  postgres = null;
}

const concurrentlyBin = resolve(
  repoRoot,
  "node_modules/concurrently/dist/bin/concurrently.js",
);
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";

let child = null;
let shuttingDown = false;

async function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (child && child.pid && !child.killed) {
    // Kill the whole tree so tsx/vite do not survive an abrupt exit.
    if (process.platform === "win32") {
      try {
        execFileSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
          stdio: "ignore",
        });
      } catch {
        // Already exited.
      }
    } else {
      child.kill("SIGINT");
    }
  }
  await stopDatabase();
  process.exit(code);
}

process.on("SIGINT", () => void shutdown(0));
process.on("SIGTERM", () => void shutdown(0));

await ensureDatabase();

console.log("[dev] starting API and web dev servers...");
child = spawn(
  process.execPath,
  [
    concurrentlyBin,
    "-n",
    "api,web",
    "-c",
    "green,cyan",
    `${npmCommand} run dev -w @stepup/api`,
    `${npmCommand} run dev -w @stepup/web`,
  ],
  { stdio: "inherit" },
);

child.on("exit", (code) => void shutdown(code ?? 0));
