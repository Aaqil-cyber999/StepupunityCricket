import { sql } from "./db/client.ts";

let ensuredPromise: Promise<void> | null = null;

export function ensureTeamAccountsTable(): Promise<void> {
  if (!ensuredPromise) {
    ensuredPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS "team_accounts" (
          "id" text PRIMARY KEY NOT NULL,
          "team_id" text NOT NULL REFERENCES "teams"("id") ON UPDATE CASCADE ON DELETE CASCADE,
          "username" varchar(80) NOT NULL,
          "password_hash" text NOT NULL,
          "is_active" boolean DEFAULT true NOT NULL,
          "last_login_at" timestamp(3) with time zone,
          "created_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
          "updated_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
        )
      `;
      await sql`CREATE UNIQUE INDEX IF NOT EXISTS "team_accounts_team_id_key" ON "team_accounts" ("team_id")`;
      await sql`CREATE UNIQUE INDEX IF NOT EXISTS "team_accounts_username_lower_key" ON "team_accounts" (lower((username)::text))`;
    })().catch((error) => {
      ensuredPromise = null;
      throw error;
    });
  }
  return ensuredPromise;
}
