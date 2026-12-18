import { Router } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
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
import { loadMatchNumberMap } from "../../lib/matchNumber.js";
import {
  applyLiveScorecard,
  applyScorecard,
  clearScorecardFacts,
  recomputeMatchStats,
} from "../../lib/scorecard.js";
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
  draftData: z.unknown().optional(),
  expectedUpdatedAt: z.string().datetime().optional(),
});

const matchInclude = {
  tournament: { select: { id: true, name: true, slug: true } },
  group: { select: { id: true, name: true } },
  teamA: { select: { id: true, name: true, shortName: true, colorHex: true } },
  teamB: { select: { id: true, name: true, shortName: true, colorHex: true } },
  winner: { select: { id: true, name: true } },
} satisfies Prisma.MatchInclude;

/** GET /api/v1/admin/matches/:id/squads - real rosters for the scoring wizard. */
matchesRouter.get("/:id/squads", async (req, res, next) => {
  try {
    const match = await prisma.match.findUnique({
      where: { id: req.params.id },
      select: {
        id: true,
        tournamentId: true,
        teamAId: true,
        teamBId: true,
        teamA: { select: { id: true, name: true, shortName: true } },
        teamB: { select: { id: true, name: true, shortName: true } },
      },
    });
    if (!match) return fail(res, 404, "NOT_FOUND", "Match not found.");

    const memberships = await prisma.teamMembership.findMany({
      where: {
        tournamentId: match.tournamentId,
        teamId: { in: [match.teamAId, match.teamBId] },
        leftAt: null,
      },
      select: {
        teamId: true,
        player: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            displayName: true,
            playingRole: true,
          },
        },
      },
      orderBy: [{ player: { firstName: "asc" } }, { player: { lastName: "asc" } }],
    });

    const playersFor = (teamId: string) =>
      memberships
        .filter((membership) => membership.teamId === teamId)
        .map((membership) => ({
          id: membership.player.id,
          name:
            membership.player.displayName?.trim() ||
            [membership.player.firstName, membership.player.lastName]
              .filter(Boolean)
              .join(" ")
              .trim(),
          role: membership.player.playingRole,
        }));

    return res.json({
      teamA: { ...match.teamA, players: playersFor(match.teamAId) },
      teamB: { ...match.teamB, players: playersFor(match.teamBId) },
    });
  } catch (error) {
    next(error);
  }
});

/** GET /api/v1/admin/matches/:id */
matchesRouter.get("/:id", async (req, res, next) => {
  try {
    const match = await prisma.match.findUnique({
      where: { id: req.params.id },
      include: matchInclude,
    });
    if (!match) return fail(res, 404, "NOT_FOUND", "Match not found.");
    const matchNumbers = await loadMatchNumberMap([match.tournamentId]);
    return res.json({
      ...match,
      matchNumber: matchNumbers.get(match.id) ?? "M-001",
    });
  } catch (error) {
    next(error);
  }
});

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

    const matchNumbers = await loadMatchNumberMap(
      items.map((m) => m.tournamentId),
    );

    res.set("Cache-Control", "no-store");
    return res.json({
      items: items.map((m) => ({
        ...m,
        matchNumber: matchNumbers.get(m.id) ?? "M-001",
      })),
      page,
      pageSize,
      total,
    });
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

    const { reason, expectedUpdatedAt, ...changes } = input.data;

    if (expectedUpdatedAt) {
      const expectedMs = new Date(expectedUpdatedAt).getTime();
      const actualMs = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
      if (actualMs > expectedMs + 1000) {
        return fail(
          res,
          409,
          "VERSION_CONFLICT",
          "Another admin updated this match. Reload the latest scorecard or overwrite.",
        );
      }
    }

    // Clearing a live draft (draftData: null) must also remove the innings
    // totals that were synced for the public scorecard, and put a merely-LIVE
    // fixture back to SCHEDULED. Finalised matches keep their innings.
    const clearsLiveDraft =
      changes.draftData === null &&
      changes.status === undefined &&
      ["SCHEDULED", "LIVE"].includes(existing.status);

    const completesNow =
      changes.status === "COMPLETED" || existing.status === "COMPLETED";
    const draftHasInnings =
      Boolean(changes.draftData) &&
      typeof changes.draftData === "object" &&
      Array.isArray((changes.draftData as { innings?: unknown }).innings) &&
      ((changes.draftData as { innings: unknown[] }).innings.length > 0);
    // A scored ball means the fixture is live. The wizard also sends this
    // explicitly, but deriving it here keeps API clients (and older deployments)
    // from storing facts on a fixture that still looks scheduled.
    const startsLive =
      draftHasInnings &&
      !completesNow &&
      changes.status === undefined &&
      existing.status === "SCHEDULED";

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
        status: clearsLiveDraft ? "SCHEDULED" : startsLive ? "LIVE" : changes.status,
        venue: changes.venue === undefined ? undefined : changes.venue || null,
        round: changes.round === undefined ? undefined : changes.round ?? null,
        resultNote: changes.resultNote === undefined ? undefined : changes.resultNote || null,
        draftData:
          changes.draftData === undefined ||
          (changes.draftData === null && !clearsLiveDraft)
            ? undefined
            : changes.draftData === null
              ? Prisma.DbNull
              : (changes.draftData as Prisma.InputJsonValue),
      },
      include: matchInclude,
    });

    // A scorecard is the single source of truth. Finalising persists the whole
    // card and closes the match; live drafts persist the same fact rows (so
    // player/team stats and leaderboards move after the first ball) while the
    // fixture stays LIVE.
    if (changes.draftData && completesNow) {
      await applyScorecard(match.id, changes.draftData, req.admin?.id);
    } else if (changes.draftData) {
      await applyLiveScorecard(match.id, changes.draftData);
    } else if (clearsLiveDraft) {
      await clearScorecardFacts(match.id);
    } else if (changes.status === "LIVE" && existing.draftData) {
      // Opening the scoring wizard on a fixture that was scored before live
      // facts existed re-materialises the saved draft into the fact tables, so
      // player/team stats and leaderboards heal without waiting for a new ball.
      // Only do this when the facts are actually missing, so the status patch
      // can never overwrite a newer autosave.
      const facts = await prisma.match.findUnique({
        where: { id: match.id },
        select: {
          _count: { select: { battingEntries: true, bowlingEntries: true } },
        },
      });
      if (
        !facts ||
        (facts._count.battingEntries === 0 && facts._count.bowlingEntries === 0)
      ) {
        await applyLiveScorecard(match.id, existing.draftData);
      }
    } else if (
      existing.status === "COMPLETED" ||
      changes.status !== undefined ||
      changes.resultType !== undefined ||
      changes.winnerTeamId !== undefined
    ) {
      // Status/result corrections change played/wins/player-of-the-match counts.
      await recomputeMatchStats(match.id);
    }

    const fresh = await prisma.match.findUnique({
      where: { id: match.id },
      include: matchInclude,
    });

    await recordAudit(req, "MATCH_UPDATE", "Match", match.id, {
      reason,
      before: existing,
      after: fresh ?? match,
    });
    return res.json(fresh ?? match);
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
