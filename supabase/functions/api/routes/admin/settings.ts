import { Hono } from "hono";
import {
  DEFAULT_SETTINGS,
  settingsInputSchema,
  systemSettingsSchema,
} from "@stepup/shared";
import { db, schema } from "../../lib/db/client.ts";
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
      if (!latest) return row.updatedAt;
      return new Date(row.updatedAt) > new Date(latest) ? row.updatedAt : latest;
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
  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    for (const [key, value] of Object.entries(input.data)) {
      await tx
        .insert(schema.systemSettings)
        .values({
          key,
          value,
          updatedAt: now,
          updatedById: admin?.id ?? null,
        })
        .onConflictDoUpdate({
          target: schema.systemSettings.key,
          set: {
            value,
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
