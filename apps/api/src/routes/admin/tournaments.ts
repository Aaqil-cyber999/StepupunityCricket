import { Router } from "express";
import type { Prisma } from "@prisma/client";
import {
  canTransitionTournament,
  createTournamentInputSchema,
  slugSchema,
  tournamentQuerySchema,
  tournamentStatusChangeSchema,
  updateTournamentInputSchema,
} from "@stepup/shared";
import { prisma } from "../../lib/prisma.js";
import {
  fail,
  invalidInput,
  recordAudit,
  uniqueTournamentSlug,
} from "./shared.js";

export const tournamentsRouter = Router();

/** GET /api/v1/admin/tournaments */
tournamentsRouter.get("/", async (req, res, next) => {
  try {
    const query = tournamentQuerySchema.safeParse(req.query);
    if (!query.success) return invalidInput(res, query.error.issues);
    const { status, year, upcoming, page, pageSize } = query.data;

    const where: Prisma.TournamentWhereInput = {};
    if (status) where.status = status;

    const startDate: Prisma.DateTimeFilter = {};
    if (year) {
      startDate.gte = new Date(Date.UTC(year, 0, 1));
      startDate.lt = new Date(Date.UTC(year + 1, 0, 1));
    }
    if (upcoming === "true") startDate.gte = new Date();
    if (Object.keys(startDate).length > 0) where.startDate = startDate;

    if (upcoming === "true") {
      where.status = status ?? { notIn: ["COMPLETED", "CANCELLED"] };
    }

    const [items, total] = await prisma.$transaction([
      prisma.tournament.findMany({
        where,
        orderBy: [{ startDate: "desc" }, { name: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { _count: { select: { teams: true, matches: true, registrations: true } } },
      }),
      prisma.tournament.count({ where }),
    ]);

    res.set("Cache-Control", "no-store");
    return res.json({ items, page, pageSize, total });
  } catch (error) {
    next(error);
  }
});

/** GET /api/v1/admin/tournaments/:id */
tournamentsRouter.get("/:id", async (req, res, next) => {
  try {
    const tournament = await prisma.tournament.findUnique({
      where: { id: req.params.id },
      include: {
        _count: { select: { teams: true, matches: true, registrations: true } },
      },
    });
    if (!tournament) return fail(res, 404, "NOT_FOUND", "Tournament not found.");
    return res.json(tournament);
  } catch (error) {
    next(error);
  }
});

/** POST /api/v1/admin/tournaments */
tournamentsRouter.post("/", async (req, res, next) => {
  try {
    const input = createTournamentInputSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);

    const data = input.data;
    if (data.endDate && data.endDate < data.startDate) {
      return fail(res, 400, "INVALID_INPUT", "The end date cannot be before the start date.");
    }

    const slug = await uniqueTournamentSlug(data.name);
    const tournament = await prisma.tournament.create({
      data: {
        ...data,
        slug,
        createdById: req.admin?.id ?? null,
      },
    });

    await recordAudit(req, "TOURNAMENT_CREATE", "Tournament", tournament.id, {
      after: tournament,
    });

    return res.status(201).json(tournament);
  } catch (error) {
    next(error);
  }
});

/** PATCH /api/v1/admin/tournaments/:id */
tournamentsRouter.patch("/:id", async (req, res, next) => {
  try {
    const input = updateTournamentInputSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);

    const existing = await prisma.tournament.findUnique({
      where: { id: req.params.id },
    });
    if (!existing) return fail(res, 404, "NOT_FOUND", "Tournament not found.");

    if (
      input.data.knockoutTeams !== undefined &&
      input.data.knockoutTeams !== existing.knockoutTeams
    ) {
      const knockoutMatches = await prisma.match.count({
        where: { tournamentId: existing.id, bracketSlot: { not: null } },
      });
      if (knockoutMatches > 0) {
        return fail(
          res,
          409,
          "KNOCKOUT_FIXTURES_EXIST",
          "Knockout fixtures already exist. Delete them before changing the knockout stage.",
        );
      }
    }

    const startDate = input.data.startDate ?? existing.startDate;
    const endDate = input.data.endDate ?? existing.endDate;
    if (endDate && endDate < startDate) {
      return fail(res, 400, "INVALID_INPUT", "The end date cannot be before the start date.");
    }

    const tournament = await prisma.tournament.update({
      where: { id: existing.id },
      data: input.data,
    });

    if (
      input.data.oversPerInnings !== undefined ||
      input.data.playersPerSide !== undefined
    ) {
      await prisma.match.updateMany({
        where: {
          tournamentId: tournament.id,
          status: { in: ["SCHEDULED", "LIVE"] },
        },
        data: {
          oversPerInnings: tournament.oversPerInnings,
          playersPerSide: tournament.playersPerSide,
        },
      });
    }

    await recordAudit(req, "TOURNAMENT_UPDATE", "Tournament", tournament.id, {
      before: existing,
      after: tournament,
    });

    return res.json(tournament);
  } catch (error) {
    next(error);
  }
});

/** PATCH /api/v1/admin/tournaments/:id/status */
tournamentsRouter.patch("/:id/status", async (req, res, next) => {
  try {
    const input = tournamentStatusChangeSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);

    const existing = await prisma.tournament.findUnique({
      where: { id: req.params.id },
    });
    if (!existing) return fail(res, 404, "NOT_FOUND", "Tournament not found.");

    if (!canTransitionTournament(existing.status, input.data.status)) {
      return fail(
        res,
        409,
        "INVALID_TRANSITION",
        `A tournament cannot move from ${existing.status} to ${input.data.status}.`,
      );
    }

    if (
      ["POSTPONED", "CANCELLED"].includes(input.data.status) &&
      !input.data.reason
    ) {
      return fail(
        res,
        400,
        "INVALID_INPUT",
        "A reason is required for this status change.",
      );
    }

    const tournament = await prisma.tournament.update({
      where: { id: existing.id },
      data: {
        status: input.data.status,
        statusReason: input.data.reason ?? null,
      },
    });

    await recordAudit(req, "TOURNAMENT_STATUS", "Tournament", tournament.id, {
      reason: input.data.reason,
      before: { status: existing.status },
      after: { status: tournament.status },
    });

    return res.json(tournament);
  } catch (error) {
    next(error);
  }
});

/** GET /api/v1/admin/tournaments/slug/:slug - used by the public linker. */
tournamentsRouter.get("/slug/:slug", async (req, res, next) => {
  try {
    const slug = slugSchema.safeParse(req.params.slug);
    if (!slug.success) return invalidInput(res, slug.error.issues);
    const tournament = await prisma.tournament.findUnique({
      where: { slug: slug.data },
    });
    if (!tournament) return fail(res, 404, "NOT_FOUND", "Tournament not found.");
    return res.json(tournament);
  } catch (error) {
    next(error);
  }
});

/** DELETE /api/v1/admin/tournaments/:id */
tournamentsRouter.delete("/:id", async (req, res, next) => {
  try {
    const tournament = await prisma.tournament.findUnique({
      where: { id: req.params.id },
      include: {
        _count: { select: { teams: true, matches: true, registrations: true } },
      },
    });
    if (!tournament) return fail(res, 404, "NOT_FOUND", "Tournament not found.");
    if (tournament._count.teams > 0 || tournament._count.matches > 0 || tournament._count.registrations > 0) {
      return fail(
        res,
        409,
        "TOURNAMENT_IN_USE",
        "This tournament has teams, matches or registrations and cannot be deleted.",
      );
    }

    await prisma.tournament.delete({ where: { id: tournament.id } });
    await recordAudit(req, "TOURNAMENT_DELETE", "Tournament", tournament.id, {
      before: tournament,
    });
    return res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
