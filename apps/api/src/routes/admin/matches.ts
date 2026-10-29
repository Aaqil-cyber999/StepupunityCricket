import { Router } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import {
  createMatchInputSchema,
  matchQuerySchema,
  matchStageSchema,
  matchStatusSchema,
  marginTypeSchema,
  reasonSchema,
  resultTypeSchema,
} from "@stepup/shared";
import { prisma } from "../../lib/prisma.js";
import { fail, invalidInput, recordAudit } from "./shared.js";

export const matchesRouter = Router();

const createAdminMatchSchema = createMatchInputSchema.extend({
  tournamentId: z.string().min(1),
  groupId: z.string().min(1).nullable().optional(),
});

const updateMatchSchema = z.object({
  stage: matchStageSchema.optional(),
  round: z.number().int().min(1).max(100).nullable().optional(),
  scheduledAt: z.coerce.date().optional(),
  venue: z.string().trim().max(160).nullable().optional(),
  status: matchStatusSchema.optional(),
  reason: reasonSchema.optional(),
  resultType: resultTypeSchema.optional(),
  winnerTeamId: z.string().min(1).nullable().optional(),
  marginType: marginTypeSchema.nullable().optional(),
  marginValue: z.number().int().min(0).nullable().optional(),
  resultNote: z.string().trim().max(500).nullable().optional(),
});

const matchInclude = {
  tournament: { select: { id: true, name: true, slug: true } },
  group: { select: { id: true, name: true } },
  teamA: { select: { id: true, name: true, shortName: true, colorHex: true } },
  teamB: { select: { id: true, name: true, shortName: true, colorHex: true } },
  winner: { select: { id: true, name: true } },
} satisfies Prisma.MatchInclude;

/** GET /api/v1/admin/matches */
matchesRouter.get("/", async (req, res, next) => {
  try {
    const query = matchQuerySchema.safeParse(req.query);
    if (!query.success) return invalidInput(res, query.error.issues);
    const { tournamentId, teamId, status, stage, from, to, page, pageSize } =
      query.data;

    const where: Prisma.MatchWhereInput = {};
    if (tournamentId) where.tournamentId = tournamentId;
    if (status) where.status = status;
    if (stage) where.stage = stage;
    if (teamId) where.OR = [{ teamAId: teamId }, { teamBId: teamId }];
    if (from || to) {
      where.scheduledAt = {};
      if (from) where.scheduledAt.gte = from;
      if (to) where.scheduledAt.lte = to;
    }

    const [items, total] = await prisma.$transaction([
      prisma.match.findMany({
        where,
        orderBy: [{ scheduledAt: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: matchInclude,
      }),
      prisma.match.count({ where }),
    ]);

    res.set("Cache-Control", "no-store");
    return res.json({ items, page, pageSize, total });
  } catch (error) {
    next(error);
  }
});

/** POST /api/v1/admin/matches */
matchesRouter.post("/", async (req, res, next) => {
  try {
    const input = createAdminMatchSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);
    const data = input.data;

    if (data.teamAId === data.teamBId) {
      return fail(res, 400, "INVALID_INPUT", "A match needs two different teams.");
    }

    const tournament = await prisma.tournament.findUnique({
      where: { id: data.tournamentId },
      select: {
        id: true,
        status: true,
        oversPerInnings: true,
        playersPerSide: true,
      },
    });
    if (!tournament) return fail(res, 404, "NOT_FOUND", "Tournament not found.");
    if (["COMPLETED", "CANCELLED"].includes(tournament.status)) {
      return fail(res, 409, "TOURNAMENT_CLOSED", "This tournament is closed.");
    }

    const teams = await prisma.team.findMany({
      where: { id: { in: [data.teamAId, data.teamBId] }, tournamentId: tournament.id },
      select: { id: true },
    });
    if (teams.length !== 2) {
      return fail(
        res,
        400,
        "INVALID_INPUT",
        "Both teams must belong to the selected tournament.",
      );
    }

    if (data.groupId) {
      const group = await prisma.tournamentGroup.findFirst({
        where: { id: data.groupId, tournamentId: tournament.id },
        select: {
          id: true,
          teams: {
            where: { teamId: { in: [data.teamAId, data.teamBId] } },
            select: { teamId: true },
          },
        },
      });
      if (!group) {
        return fail(res, 404, "NOT_FOUND", "Group not found in this tournament.");
      }
      if (group.teams.length !== 2) {
        return fail(
          res,
          400,
          "TEAMS_NOT_IN_GROUP",
          "Both teams must belong to the selected group.",
        );
      }
    }

    const match = await prisma.match.create({
      data: {
        tournamentId: tournament.id,
        groupId: data.groupId ?? null,
        stage: data.stage,
        round: data.round ?? null,
        teamAId: data.teamAId,
        teamBId: data.teamBId,
        scheduledAt: data.scheduledAt,
        venue: data.venue || null,
        oversPerInnings: tournament.oversPerInnings,
        playersPerSide: tournament.playersPerSide,
      },
      include: matchInclude,
    });

    await recordAudit(req, "MATCH_CREATE", "Match", match.id, { after: match });
    return res.status(201).json(match);
  } catch (error) {
    next(error);
  }
});

/** PATCH /api/v1/admin/matches/:id */
matchesRouter.patch("/:id", async (req, res, next) => {
  try {
    const input = updateMatchSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);

    const existing = await prisma.match.findUnique({ where: { id: req.params.id } });
    if (!existing) return fail(res, 404, "NOT_FOUND", "Match not found.");

    const { reason, ...changes } = input.data;

    if (changes.status === "COMPLETED" && !changes.resultType && !existing.resultType) {
      return fail(
        res,
        400,
        "RESULT_REQUIRED",
        "Complete the scorecard to finish this match, or record a result first.",
      );
    }

    if (changes.winnerTeamId && ![existing.teamAId, existing.teamBId].includes(changes.winnerTeamId)) {
      return fail(res, 400, "INVALID_INPUT", "The winner must be one of the two teams.");
    }

    const match = await prisma.match.update({
      where: { id: existing.id },
      data: {
        ...changes,
        venue: changes.venue === undefined ? undefined : changes.venue || null,
        round: changes.round === undefined ? undefined : changes.round ?? null,
        resultNote: changes.resultNote === undefined ? undefined : changes.resultNote || null,
      },
      include: matchInclude,
    });

    await recordAudit(req, "MATCH_UPDATE", "Match", match.id, {
      reason,
      before: existing,
      after: match,
    });
    return res.json(match);
  } catch (error) {
    next(error);
  }
});

/** DELETE /api/v1/admin/matches/:id - only before a scorecard exists. */
matchesRouter.delete("/:id", async (req, res, next) => {
  try {
    const match = await prisma.match.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { innings: true, revisions: true } } },
    });
    if (!match) return fail(res, 404, "NOT_FOUND", "Match not found.");
    if (match._count.innings > 0 || match._count.revisions > 0) {
      return fail(
        res,
        409,
        "MATCH_IN_USE",
        "A match with scorecard data cannot be deleted.",
      );
    }

    await prisma.match.delete({ where: { id: match.id } });
    await recordAudit(req, "MATCH_DELETE", "Match", match.id, { before: match });
    return res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
