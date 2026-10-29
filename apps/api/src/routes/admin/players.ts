import { Router } from "express";
import type { Prisma } from "@prisma/client";
import {
  createPlayerInputSchema,
  playerQuerySchema,
  updatePlayerInputSchema,
} from "@stepup/shared";
import { prisma } from "../../lib/prisma.js";
import { fail, invalidInput, recordAudit } from "./shared.js";

export const playersRouter = Router();

const orderByFor = (
  sort: "name" | "runs" | "wickets" | "catches" | "newest",
  order: "asc" | "desc",
): Prisma.PlayerOrderByWithRelationInput[] => {
  switch (sort) {
    case "runs":
      return [{ statCache: { runs: order } }, { lastName: "asc" }];
    case "wickets":
      return [{ statCache: { wickets: order } }, { lastName: "asc" }];
    case "catches":
      return [{ statCache: { catches: order } }, { lastName: "asc" }];
    case "newest":
      return [{ createdAt: order }];
    default:
      return [{ lastName: order }, { firstName: order }];
  }
};

/** GET /api/v1/admin/players */
playersRouter.get("/", async (req, res, next) => {
  try {
    const query = playerQuerySchema.safeParse(req.query);
    if (!query.success) return invalidInput(res, query.error.issues);
    const { q, role, active, sort, order, page, pageSize } = query.data;

    const where: Prisma.PlayerWhereInput = { mergedIntoId: null };
    if (role) where.playingRole = role;
    if (active === "true") where.isActive = true;
    if (active === "false") where.isActive = false;
    if (q) {
      where.OR = [
        { firstName: { contains: q, mode: "insensitive" } },
        { lastName: { contains: q, mode: "insensitive" } },
        { displayName: { contains: q, mode: "insensitive" } },
      ];
    }

    const [items, total] = await prisma.$transaction([
      prisma.player.findMany({
        where,
        orderBy: orderByFor(sort, order ?? (sort === "name" ? "asc" : "desc")),
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          memberships: {
            where: { leftAt: null },
            orderBy: { joinedAt: "desc" },
            include: {
              team: {
                select: {
                  id: true,
                  name: true,
                  shortName: true,
                  colorHex: true,
                  tournament: { select: { id: true, name: true } },
                },
              },
            },
          },
          statCache: {
            select: { matchesPlayed: true, runs: true, wickets: true, catches: true },
          },
        },
      }),
      prisma.player.count({ where }),
    ]);

    res.set("Cache-Control", "no-store");
    return res.json({ items, page, pageSize, total });
  } catch (error) {
    next(error);
  }
});

/** POST /api/v1/admin/players */
playersRouter.post("/", async (req, res, next) => {
  try {
    const input = createPlayerInputSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);

    const player = await prisma.player.create({
      data: {
        ...input.data,
        displayName: input.data.displayName || null,
        bio: input.data.bio || null,
      },
    });

    await recordAudit(req, "PLAYER_CREATE", "Player", player.id, {
      after: player,
    });

    return res.status(201).json(player);
  } catch (error) {
    next(error);
  }
});

/** PATCH /api/v1/admin/players/:id */
playersRouter.patch("/:id", async (req, res, next) => {
  try {
    const input = updatePlayerInputSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);

    const existing = await prisma.player.findUnique({
      where: { id: req.params.id },
    });
    if (!existing) return fail(res, 404, "NOT_FOUND", "Player not found.");

    const player = await prisma.player.update({
      where: { id: existing.id },
      data: input.data,
    });

    await recordAudit(req, "PLAYER_UPDATE", "Player", player.id, {
      before: existing,
      after: player,
    });

    return res.json(player);
  } catch (error) {
    next(error);
  }
});
