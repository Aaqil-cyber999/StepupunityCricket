import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as relations from "./relations.ts";
import * as schema from "./schema.ts";

const connectionString =
  Deno.env.get("DATABASE_URL") ?? Deno.env.get("SUPABASE_DB_URL");

if (!connectionString) {
  throw new Error("DATABASE_URL is required to connect to PostgreSQL.");
}

const isLocalDatabase = /(?:localhost|127\.0\.0\.1)/.test(connectionString);

const globalForDb = globalThis as unknown as {
  stepUpSql?: ReturnType<typeof postgres>;
};

export const sql =
  globalForDb.stepUpSql ??
  postgres(connectionString, {
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
    ssl: isLocalDatabase ? false : "require",
  });

if (Deno.env.get("DENO_ENV") !== "production") {
  globalForDb.stepUpSql = sql;
}

export const db = drizzle(sql, {
  schema: { ...schema, ...relations },
});

export { schema };
