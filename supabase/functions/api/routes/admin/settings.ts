import { Hono } from "hono";
import { sql } from "drizzle-orm";
import {
  DEFAULT_SETTINGS,
  settingsInputSchema,
  systemSettingsSchema,
} from "@stepup/shared";
import { db, schema, sql as rawSql } from "../../lib/db/client.ts";
import type { AppVariables } from "../../lib/requireAdmin.ts";
import { fail, invalidInput, isSuperAdmin, recordAudit } from "./shared.ts";

export const settingsRouter = new Hono<{ Variables: AppVariables }>();

settingsRouter.get("/", async (c) => {
  const rows = await db.select().from(schema.systemSettings);
  const stored: Record<string, unknown> = {};
  for (const row of rows) stored[row.key] = row.value;

  const parsed = systemSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, ...stored });

  c.header("Cache-Control", "no-store");
  return c.json({
    settings: parsed.success ? parsed.data : DEFAULT_SETTINGS,
    canEdit: isSuperAdmin(c),
    updatedAt: rows.reduce<string | null>((latest, row) => {
      const iso =
        row.updatedAt instanceof Date
          ? row.updatedAt.toISOString()
          : String(row.updatedAt);
      if (!latest) return iso;
      return new Date(iso) > new Date(latest) ? iso : latest;
    }, null),
  });
});

settingsRouter.put("/", async (c) => {
  if (!isSuperAdmin(c)) {
    return fail(
      c,
      403,
      "FORBIDDEN",
      "Only a super admin can change system settings.",
    );
  }

  const body = await c.req.json().catch(() => null);
  const input = settingsInputSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);

  const before = await db.select().from(schema.systemSettings);
  const admin = c.get("admin");
  const now = new Date();

  await db.transaction(async (tx) => {
    for (const [key, value] of Object.entries(input.data)) {
      const jsonbValue = sql`${JSON.stringify(value)}::jsonb`;
      await tx
        .insert(schema.systemSettings)
        .values({
          key,
          value: jsonbValue,
          updatedAt: now,
          updatedById: admin?.id ?? null,
        })
        .onConflictDoUpdate({
          target: schema.systemSettings.key,
          set: {
            value: jsonbValue,
            updatedAt: now,
            updatedById: admin?.id ?? null,
          },
        });
    }
  });

  await recordAudit(c, "SETTINGS_UPDATE", "SystemSetting", "global", {
    before: before.map((row) => ({ key: row.key, value: row.value })),
    after: input.data,
  });

  return c.json({ settings: input.data, canEdit: true });
});

settingsRouter.get("/backup", async (c) => {
  if (!isSuperAdmin(c)) {
    return fail(
      c,
      403,
      "FORBIDDEN",
      "Only a super admin can export a full database backup.",
    );
  }

  const tables = [
    "tournaments",
    "teams",
    "players",
    "team_memberships",
    "player_registrations",
    "team_applications",
    "player_applications",
    "tournament_groups",
    "group_teams",
    "matches",
    "match_players",
    "innings",
    "batting_entries",
    "bowling_entries",
    "awards",
    "player_stat_cache",
    "match_revisions",
    "system_settings",
    "audit_logs",
  ] as const;

  const data: Record<string, unknown[]> = {};
  for (const table of tables) {
    data[table] = await rawSql.unsafe(`SELECT * FROM "${table}"`);
  }

  // Optional additive tables (may or may not exist yet) and accounts without password_hash.
  const optionalTables = [
    "custom_fixture_configs",
    "custom_fixture_groups",
    "custom_fixture_matches",
  ] as const;
  for (const table of optionalTables) {
    try {
      data[table] = await rawSql.unsafe(`SELECT * FROM "${table}"`);
    } catch {
      data[table] = [];
    }
  }

  data.users = await db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      role: schema.users.role,
      isActive: schema.users.isActive,
      mustChangePassword: schema.users.mustChangePassword,
      lastLoginAt: schema.users.lastLoginAt,
      createdAt: schema.users.createdAt,
      updatedAt: schema.users.updatedAt,
    })
    .from(schema.users);

  try {
    data.team_accounts = await db
      .select({
        id: schema.teamAccounts.id,
        teamId: schema.teamAccounts.teamId,
        username: schema.teamAccounts.username,
        isActive: schema.teamAccounts.isActive,
        lastLoginAt: schema.teamAccounts.lastLoginAt,
        createdAt: schema.teamAccounts.createdAt,
        updatedAt: schema.teamAccounts.updatedAt,
      })
      .from(schema.teamAccounts);
  } catch {
    data.team_accounts = [];
  }

  const exportedAt = new Date().toISOString();
  const dateTag = exportedAt.slice(0, 10);
  await recordAudit(c, "DATABASE_BACKUP_EXPORT", "Database", "all", {
    after: {
      exportedAt,
      counts: Object.fromEntries(
        Object.entries(data).map(([k, v]) => [k, v.length]),
      ),
    },
  });

  c.header("Cache-Control", "no-store");
  c.header(
    "Content-Disposition",
    `attachment; filename="stepup-db-backup-${dateTag}.json"`,
  );
  return c.json({
    exportedAt,
    tables: data,
  });
});
