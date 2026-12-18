import { sql } from "./db/client.ts";

let ensuredPromise: Promise<void> | null = null;

export function ensureCustomFixtureTables(): Promise<void> {
  if (!ensuredPromise) {
    ensuredPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS "custom_fixture_configs" (
          "id" text PRIMARY KEY NOT NULL,
          "tournament_id" text NOT NULL REFERENCES "tournaments"("id") ON UPDATE CASCADE ON DELETE CASCADE,
          "fixture_mode" varchar(30) DEFAULT 'KNOCKOUT' NOT NULL,
          "round2_unlocked" boolean DEFAULT false NOT NULL,
          "round3_confirmed" boolean DEFAULT false NOT NULL,
          "created_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
          "updated_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
        )
      `;
      await sql`CREATE UNIQUE INDEX IF NOT EXISTS "custom_fixture_configs_tournament_id_key" ON "custom_fixture_configs" ("tournament_id")`;

      await sql`
        CREATE TABLE IF NOT EXISTS "custom_fixture_groups" (
          "id" text PRIMARY KEY NOT NULL,
          "tournament_id" text NOT NULL REFERENCES "tournaments"("id") ON UPDATE CASCADE ON DELETE CASCADE,
          "round_number" integer NOT NULL,
          "group_code" varchar(4) NOT NULL,
          "slot1_team_id" text NOT NULL REFERENCES "teams"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
          "slot2_team_id" text NOT NULL REFERENCES "teams"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
          "slot3_team_id" text NOT NULL REFERENCES "teams"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
          "created_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
          "updated_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
        )
      `;
      await sql`CREATE UNIQUE INDEX IF NOT EXISTS "custom_fixture_groups_tournament_round_group_key" ON "custom_fixture_groups" ("tournament_id", "round_number", "group_code")`;

      await sql`
        CREATE TABLE IF NOT EXISTS "custom_fixture_matches" (
          "id" text PRIMARY KEY NOT NULL,
          "tournament_id" text NOT NULL REFERENCES "tournaments"("id") ON UPDATE CASCADE ON DELETE CASCADE,
          "match_id" text NOT NULL REFERENCES "matches"("id") ON UPDATE CASCADE ON DELETE CASCADE,
          "round_number" integer NOT NULL,
          "group_code" varchar(4),
          "match_code" varchar(30) NOT NULL,
          "title" varchar(80) NOT NULL,
          "created_at" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
        )
      `;
      await sql`CREATE UNIQUE INDEX IF NOT EXISTS "custom_fixture_matches_match_id_key" ON "custom_fixture_matches" ("match_id")`;
      await sql`CREATE UNIQUE INDEX IF NOT EXISTS "custom_fixture_matches_tournament_code_key" ON "custom_fixture_matches" ("tournament_id", "match_code")`;
    })().catch((error) => {
      ensuredPromise = null;
      throw error;
    });
  }
  return ensuredPromise;
}
