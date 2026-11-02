import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { photoUrlSchema, playingRoleSchema } from "@stepup/shared";
import { prisma } from "../lib/prisma.js";

/**
 * Public self-service player applications.
 *
 * A visitor applies before a Player row exists, so this router only ever writes
 * to `player_applications`. Admins convert an approved application into an
 * official Player through `/api/v1/admin/player-applications/:id`.
 */
export const publicApplicationsRouter = Router();

const submitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: "RATE_LIMITED",
    message: "Too many registration attempts. Please wait and try again.",
  },
});

const submitApplicationSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name.").max(100),
  displayName: z.string().trim().max(80).optional().or(z.literal("")),
  contactNumber: z
    .string()
    .trim()
    .min(7, "Please enter a valid contact number.")
    .max(30),
  playingRole: playingRoleSchema,
  photoUrl: photoUrlSchema.optional().or(z.literal("")),
  bio: z.string().trim().max(2000).optional().or(z.literal("")),
});

/** Phone/contact comparison ignores formatting characters. */
export function normalizeContact(value: string): string {
  return value.replace(/[\s\-().]/g, "");
}

function publicApplication(application: {
  id: string;
  fullName: string;
  displayName: string | null;
  playingRole: string;
  photoUrl: string | null;
  bio: string | null;
  status: string;
  submittedAt: Date;
  playerId: string | null;
}) {
  return {
    id: application.id,
    fullName: application.fullName,
    displayName: application.displayName,
    playingRole: application.playingRole,
    photoUrl: application.photoUrl,
    bio: application.bio,
    status: application.status,
    submittedAt: application.submittedAt.toISOString(),
    playerId: application.playerId,
  };
}

/** POST /api/v1/player-applications */
publicApplicationsRouter.post("/", submitLimiter, async (req, res, next) => {
  try {
    const input = submitApplicationSchema.safeParse(req.body);
    if (!input.success) {
      return res.status(400).json({
        error: "INVALID_INPUT",
        message: input.error.issues[0]?.message ?? "The submitted values are not valid.",
      });
    }

    const data = input.data;
    const contact = normalizeContact(data.contactNumber);

    // One open application per contact number keeps duplicate submissions out.
    const pending = await prisma.playerApplication.findMany({
      where: { status: "PENDING" },
      select: { contactNumber: true },
    });
    if (
      pending.some(
        (application) => normalizeContact(application.contactNumber) === contact,
      )
    ) {
      return res.status(409).json({
        error: "DUPLICATE_APPLICATION",
        message:
          "A registration with this contact number is already pending admin approval.",
      });
    }

    const application = await prisma.playerApplication.create({
      data: {
        fullName: data.fullName,
        displayName: data.displayName || null,
        contactNumber: data.contactNumber,
        playingRole: data.playingRole,
        photoUrl: data.photoUrl || null,
        bio: data.bio || null,
      },
    });

    return res.status(201).json({
      ok: true,
      application: publicApplication(application),
    });
  } catch (error) {
    next(error);
  }
});
