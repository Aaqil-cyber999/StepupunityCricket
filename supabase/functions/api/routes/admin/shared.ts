import type { Context } from "hono";
import { eq } from "drizzle-orm";
import { slugify } from "@stepup/shared";
import { db, schema } from "../../lib/db/client.ts";
import type { AppVariables } from "../../lib/requireAdmin.ts";

export type AdminContext = Context<{ Variables: AppVariables }>;

export function fail(
  c: Context,
  status: 400 | 401 | 403 | 404 | 409 | 422 | 423 | 500,
  code: string,
  message: string,
) {
  return c.json({ error: code, message }, status);
}

export function invalidInput(
  c: Context,
  issues: Array<{ message: string }> | undefined,
  fallback = "The submitted values are not valid.",
) {
  return fail(c, 400, "INVALID_INPUT", issues?.[0]?.message ?? fallback);
}

function jsonValue(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  return JSON.parse(JSON.stringify(value));
}

export async function recordAudit(
  c: AdminContext,
  action: string,
  entityType: string,
  entityId: string,
  extra: { reason?: string; before?: unknown; after?: unknown } = {},
): Promise<void> {
  try {
    const admin = c.get("admin");
    const ip =
      c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
      c.req.header("cf-connecting-ip") ??
      null;
    await db.insert(schema.auditLogs).values({
      id: crypto.randomUUID(),
      actorId: admin?.id ?? null,
      actorEmail: admin?.email ?? null,
      action,
      entityType,
      entityId,
      reason: extra.reason ?? null,
      before: jsonValue(extra.before),
      after: jsonValue(extra.after),
      ip: ip ? ip.slice(0, 64) : null,
      userAgent: c.req.header("user-agent")?.slice(0, 300) ?? null,
    });
  } catch (error) {
    console.error("[api] audit log failed", error);
  }
}

export async function uniqueTournamentSlug(
  name: string,
  excludeId?: string,
): Promise<string> {
  const base = slugify(name).slice(0, 120) || "tournament";
  let slug = base;

  for (let attempt = 2; attempt < 1000; attempt += 1) {
    const existing = await db.query.tournaments.findFirst({
      where: eq(schema.tournaments.slug, slug),
      columns: { id: true },
    });
    if (!existing || existing.id === excludeId) return slug;
    slug = `${base.slice(0, 130)}-${attempt}`;
  }

  return `${base}-${Date.now()}`;
}

export function isSuperAdmin(c: AdminContext): boolean {
  return c.get("admin")?.role === "SUPER_ADMIN";
}
