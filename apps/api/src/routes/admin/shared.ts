import type { Request, Response } from "express";
import type { Prisma } from "@prisma/client";
import { slugify } from "@stepup/shared";
import { prisma } from "../../lib/prisma.js";

/** Standard error response used by every admin route. */
export function fail(
  res: Response,
  status: number,
  code: string,
  message: string,
) {
  return res.status(status).json({ error: code, message });
}

/** Reports the first Zod issue in a form the UI can show directly. */
export function invalidInput(
  res: Response,
  issues: Array<{ message: string }> | undefined,
  fallback = "The submitted values are not valid.",
) {
  return fail(res, 400, "INVALID_INPUT", issues?.[0]?.message ?? fallback);
}

function json(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

/**
 * Appends an immutable audit record. Audit failures never break the actual
 * mutation - they are logged to the server console instead.
 */
export async function recordAudit(
  req: Request,
  action: string,
  entityType: string,
  entityId: string,
  extra: { reason?: string; before?: unknown; after?: unknown } = {},
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: req.admin?.id ?? null,
        actorEmail: req.admin?.email ?? null,
        action,
        entityType,
        entityId,
        reason: extra.reason ?? null,
        before: json(extra.before),
        after: json(extra.after),
        ip: req.ip ? req.ip.slice(0, 64) : null,
        userAgent: req.get("user-agent")?.slice(0, 300) ?? null,
      },
    });
  } catch (error) {
    console.error("[api] audit log failed", error);
  }
}

/** Returns a URL-safe slug that is unique across tournaments. */
export async function uniqueTournamentSlug(
  name: string,
  excludeId?: string,
): Promise<string> {
  const base = slugify(name).slice(0, 120) || "tournament";
  let slug = base;

  for (let attempt = 2; attempt < 1000; attempt += 1) {
    const existing = await prisma.tournament.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!existing || existing.id === excludeId) return slug;
    slug = `${base.slice(0, 130)}-${attempt}`;
  }

  return `${base}-${Date.now()}`;
}

/** True when the current session belongs to a SUPER_ADMIN. */
export function isSuperAdmin(req: Request): boolean {
  return req.admin?.role === "SUPER_ADMIN";
}
