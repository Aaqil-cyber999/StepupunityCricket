import { Router } from "express";
import { z } from "zod";
import { photoUrlSchema, playingRoleSchema } from "@stepup/shared";
import { prisma } from "../../lib/prisma.js";
import { fail, invalidInput, recordAudit } from "./shared.js";

export const applicationsRouter = Router();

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

const applicationInclude = {
  player: { select: { id: true, firstName: true, lastName: true, displayName: true } },
} as const;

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
  submittedAt: Date;
  reviewedAt: Date | null;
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
    submittedAt: application.submittedAt.toISOString(),
    reviewedAt: application.reviewedAt?.toISOString() ?? null,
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

/** GET /api/v1/admin/player-applications?status=PENDING */
applicationsRouter.get("/", async (req, res, next) => {
  try {
    const query = listQuerySchema.safeParse(req.query);
    if (!query.success) return invalidInput(res, query.error.issues);

    const items = await prisma.playerApplication.findMany({
      where: query.data.status ? { status: query.data.status } : undefined,
      orderBy: [{ submittedAt: "desc" }],
      include: applicationInclude,
    });

    res.set("Cache-Control", "no-store");
    return res.json({
      items: items.map(toAdminApplication),
      total: items.length,
    });
  } catch (error) {
    next(error);
  }
});

/** PATCH /api/v1/admin/player-applications/:id */
applicationsRouter.patch("/:id", async (req, res, next) => {
  try {
    const input = updateApplicationSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);

    const existing = await prisma.playerApplication.findUnique({
      where: { id: req.params.id },
      include: applicationInclude,
    });
    if (!existing) return fail(res, 404, "NOT_FOUND", "Application not found.");

    const reviewer = req.admin?.name ?? "Admin";
    const data = input.data;
    const approving = data.status === "APPROVED" && existing.status !== "APPROVED";

    if (approving) {
      // Approved applications become official Player rows. If a previous
      // partial attempt already linked a player, reuse it instead of creating
      // a duplicate.
      if (existing.playerId) {
        const application = await prisma.playerApplication.update({
          where: { id: existing.id },
          data: {
            ...data,
            status: "APPROVED",
            reviewedAt: new Date(),
            reviewedBy: reviewer,
          },
          include: applicationInclude,
        });
        return res.json({
          ok: true,
          application: toAdminApplication(application),
          player: application.player,
        });
      }

      const fullName = data.fullName ?? existing.fullName;
      const playingRole = data.playingRole ?? existing.playingRole;
      const { firstName, lastName } = splitName(fullName);
      const bowls = playingRole === "BOWLER" || playingRole === "ALL_ROUNDER";

      const result = await prisma.$transaction(async (tx) => {
        const player = await tx.player.create({
          data: {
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
          },
        });

        const application = await tx.playerApplication.update({
          where: { id: existing.id },
          data: {
            ...data,
            status: "APPROVED",
            playerId: player.id,
            reviewedAt: new Date(),
            reviewedBy: reviewer,
          },
          include: applicationInclude,
        });

        return { player, application };
      });

      await recordAudit(req, "PLAYER_APPLICATION_APPROVE", "PlayerApplication", existing.id, {
        before: existing,
        after: result.application,
      });

      return res.json({
        ok: true,
        application: toAdminApplication(result.application),
        player: result.player,
      });
    }

    const application = await prisma.playerApplication.update({
      where: { id: existing.id },
      data: {
        ...data,
        ...(data.status && data.status !== "PENDING"
          ? { reviewedAt: new Date(), reviewedBy: reviewer }
          : {}),
      },
      include: applicationInclude,
    });

    await recordAudit(
      req,
      data.status === "REJECTED" ? "PLAYER_APPLICATION_REJECT" : "PLAYER_APPLICATION_UPDATE",
      "PlayerApplication",
      existing.id,
      { before: existing, after: application },
    );

    return res.json({ ok: true, application: toAdminApplication(application) });
  } catch (error) {
    next(error);
  }
});

/** DELETE /api/v1/admin/player-applications/:id */
applicationsRouter.delete("/:id", async (req, res, next) => {
  try {
    const existing = await prisma.playerApplication.findUnique({
      where: { id: req.params.id },
    });
    if (!existing) return fail(res, 404, "NOT_FOUND", "Application not found.");

    await prisma.playerApplication.delete({ where: { id: existing.id } });
    await recordAudit(req, "PLAYER_APPLICATION_DELETE", "PlayerApplication", existing.id, {
      before: existing,
    });

    return res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
