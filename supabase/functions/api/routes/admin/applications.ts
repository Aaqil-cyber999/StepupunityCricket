import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { photoUrlSchema, playingRoleSchema } from "@stepup/shared";
import { db, schema } from "../../lib/db/client.ts";
import type { AppVariables } from "../../lib/requireAdmin.ts";
import { fail, invalidInput, recordAudit } from "./shared.ts";

export const applicationsRouter = new Hono<{ Variables: AppVariables }>();

const listQuerySchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
});

const updateApplicationSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  displayName: z.string().trim().max(80).nullable().optional(),
  contactNumber: z.string().trim().min(7).max(30).optional(),
  playingRole: playingRoleSchema.optional(),
  photoUrl: photoUrlSchema.nullable().optional(),
  bio: z.string().trim().max(2000).nullable().optional(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
  reviewNotes: z.string().trim().max(500).nullable().optional(),
});

function splitName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "Player", lastName: "Player" };
  if (parts.length === 1) return { firstName: parts[0]!.slice(0, 60), lastName: "Player" };
  return {
    firstName: parts.slice(0, -1).join(" ").slice(0, 60),
    lastName: parts[parts.length - 1]!.slice(0, 60),
  };
}

function toAdminApplication(application: {
  id: string;
  fullName: string;
  displayName: string | null;
  contactNumber: string;
  playingRole: string;
  photoUrl: string | null;
  bio: string | null;
  status: string;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  reviewNotes: string | null;
  playerId: string | null;
  player: {
    id: string;
    firstName: string;
    lastName: string;
    displayName: string | null;
  } | null;
}) {
  return {
    id: application.id,
    fullName: application.fullName,
    displayName: application.displayName,
    contactNumber: application.contactNumber,
    playingRole: application.playingRole,
    photoUrl: application.photoUrl,
    bio: application.bio,
    status: application.status,
    submittedAt: new Date(application.submittedAt).toISOString(),
    reviewedAt: application.reviewedAt
      ? new Date(application.reviewedAt).toISOString()
      : null,
    reviewedBy: application.reviewedBy,
    reviewNotes: application.reviewNotes,
    playerId: application.playerId,
    player: application.player
      ? {
          id: application.player.id,
          name:
            application.player.displayName?.trim() ||
            [application.player.firstName, application.player.lastName]
              .filter(Boolean)
              .join(" "),
        }
      : null,
  };
}

applicationsRouter.get("/", async (c) => {
  const query = listQuerySchema.safeParse({
    status: c.req.query("status") || undefined,
  });
  if (!query.success) return invalidInput(c, query.error.issues);

  const items = await db.query.playerApplications.findMany({
    where: query.data.status
      ? eq(schema.playerApplications.status, query.data.status)
      : undefined,
    orderBy: [desc(schema.playerApplications.submittedAt)],
    with: {
      player: {
        columns: { id: true, firstName: true, lastName: true, displayName: true },
      },
    },
  });

  c.header("Cache-Control", "no-store");
  return c.json({
    items: items.map(toAdminApplication),
    total: items.length,
  });
});

applicationsRouter.patch("/:id", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = updateApplicationSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);

  const id = c.req.param("id");
  const existing = await db.query.playerApplications.findFirst({
    where: eq(schema.playerApplications.id, id),
    with: {
      player: {
        columns: { id: true, firstName: true, lastName: true, displayName: true },
      },
    },
  });
  if (!existing) return fail(c, 404, "NOT_FOUND", "Application not found.");

  const reviewer = c.get("admin")?.name ?? "Admin";
  const data = input.data;
  const approving = data.status === "APPROVED" && existing.status !== "APPROVED";
  const now = new Date().toISOString();

  if (approving) {
    if (existing.playerId) {
      await db
        .update(schema.playerApplications)
        .set({
          ...data,
          status: "APPROVED",
          reviewedAt: now,
          reviewedBy: reviewer,
        })
        .where(eq(schema.playerApplications.id, existing.id));

      const updated = await db.query.playerApplications.findFirst({
        where: eq(schema.playerApplications.id, existing.id),
        with: {
          player: {
            columns: { id: true, firstName: true, lastName: true, displayName: true },
          },
        },
      });
      return c.json({
        ok: true,
        application: toAdminApplication(updated!),
        player: updated!.player,
      });
    }

    const fullName = data.fullName ?? existing.fullName;
    const playingRole = data.playingRole ?? existing.playingRole;
    const { firstName, lastName } = splitName(fullName);
    const bowls = playingRole === "BOWLER" || playingRole === "ALL_ROUNDER";

    const result = await db.transaction(async (tx) => {
      const [player] = await tx
        .insert(schema.players)
        .values({
          id: crypto.randomUUID(),
          firstName,
          lastName,
          displayName: data.displayName ?? existing.displayName ?? null,
          playingRole,
          battingStyle: "RIGHT_HAND",
          bowlingStyle: bowls ? "RIGHT_ARM_MEDIUM" : "NONE",
          photoUrl: data.photoUrl ?? existing.photoUrl ?? null,
          bio:
            data.bio ??
            existing.bio ??
            `${fullName} registered through the public player application form.`,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      await tx
        .update(schema.playerApplications)
        .set({
          ...data,
          status: "APPROVED",
          playerId: player!.id,
          reviewedAt: now,
          reviewedBy: reviewer,
        })
        .where(eq(schema.playerApplications.id, existing.id));

      const application = await tx.query.playerApplications.findFirst({
        where: eq(schema.playerApplications.id, existing.id),
        with: {
          player: {
            columns: { id: true, firstName: true, lastName: true, displayName: true },
          },
        },
      });

      return { player: player!, application: application! };
    });

    await recordAudit(
      c,
      "PLAYER_APPLICATION_APPROVE",
      "PlayerApplication",
      existing.id,
      { before: existing, after: result.application },
    );

    return c.json({
      ok: true,
      application: toAdminApplication(result.application),
      player: result.player,
    });
  }

  await db
    .update(schema.playerApplications)
    .set({
      ...data,
      ...(data.status && data.status !== "PENDING"
        ? { reviewedAt: now, reviewedBy: reviewer }
        : {}),
    })
    .where(eq(schema.playerApplications.id, existing.id));

  const application = await db.query.playerApplications.findFirst({
    where: eq(schema.playerApplications.id, existing.id),
    with: {
      player: {
        columns: { id: true, firstName: true, lastName: true, displayName: true },
      },
    },
  });

  await recordAudit(
    c,
    data.status === "REJECTED"
      ? "PLAYER_APPLICATION_REJECT"
      : "PLAYER_APPLICATION_UPDATE",
    "PlayerApplication",
    existing.id,
    { before: existing, after: application },
  );

  return c.json({ ok: true, application: toAdminApplication(application!) });
});

applicationsRouter.delete("/:id", async (c) => {
  const existing = await db.query.playerApplications.findFirst({
    where: eq(schema.playerApplications.id, c.req.param("id")),
  });
  if (!existing) return fail(c, 404, "NOT_FOUND", "Application not found.");

  await db
    .delete(schema.playerApplications)
    .where(eq(schema.playerApplications.id, existing.id));
  await recordAudit(
    c,
    "PLAYER_APPLICATION_DELETE",
    "PlayerApplication",
    existing.id,
    { before: existing },
  );

  return c.json({ ok: true });
});
