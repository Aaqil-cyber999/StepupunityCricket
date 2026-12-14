import "../loadEnv.js";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as relations from "./relations.js";
import * as schema from "./schema.js";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is required to connect to PostgreSQL.");
}

const isLocalDatabase = /(?:localhost|127\.0\.0\.1)/.test(connectionString);

const globalForDb = globalThis as unknown as {
  stepUpSql?: ReturnType<typeof postgres>;
};

const sql =
  globalForDb.stepUpSql ??
  postgres(connectionString, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
    // Supabase's poolers work best without prepared statements, and this also
    // keeps the client compatible with serverless runtimes.
    prepare: false,
    ssl: isLocalDatabase ? false : "require",
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.stepUpSql = sql;
}

export const db = drizzle(sql, {
  schema: { ...schema, ...relations },
});

export { sql };
