import { Router } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { fail, invalidInput, recordAudit } from "./shared.js";

export const teamsRouter = Router();

const colorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Colour must be a #rrggbb hex value.");

const createTeamSchema = z.object({
  tournamentId: z.string().min(1),
  name: z.string().trim().min(1).max(60),
  shortName: z.string().trim().min(1).max(6).optional().nullable(),
  colorHex: colorSchema.default("#22c55e"),
  captainPlayerId: z.string().min(1).nullable().optional(),
  viceCaptainPlayerId: z.string().min(1).nullable().optional(),
});

const updateTeamSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  shortName: z.string().trim().min(1).max(6).nullable().optional(),
  colorHex: colorSchema.optional(),
  captainPlayerId: z.string().min(1).nullable().optional(),
  viceCaptainPlayerId: z.string().min(1).nullable().optional(),
});

const memberSchema = z.object({ playerId: z.string().min(1) });

const teamInclude = {
  tournament: { select: { id: true, name: true, maxSquadSize: true } },
  captain: { select: { id: true, firstName: true, lastName: true, displayName: true } },
  viceCaptain: { select: { id: true, firstName: true, lastName: true, displayName: true } },
  memberships: {
    where: { leftAt: null },
    orderBy: { joinedAt: "asc" },
    include: {
      player: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          displayName: true,
          playingRole: true,
          isActive: true,
        },
      },
    },
  },
  _count: { select: { matchesAsTeamA: true, matchesAsTeamB: true } },
} satisfies Prisma.TeamInclude;

/** GET /api/v1/admin/teams?tournamentId= */
teamsRouter.get("/", async (req, res, next) => {
  try {
    const tournamentId =
      typeof req.query.tournamentId === "string" ? req.query.tournamentId : undefined;

    const teams = await prisma.team.findMany({
      where: tournamentId ? { tournamentId } : undefined,
      orderBy: [{ tournament: { startDate: "desc" } }, { name: "asc" }],
      take: 200,
      include: teamInclude,
    });

    res.set("Cache-Control", "no-store");
    return res.json({ items: teams });
  } catch (error) {
    next(error);
  }
});

/** POST /api/v1/admin/teams */
teamsRouter.post("/", async (req, res, next) => {
  try {
    const input = createTeamSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);
    const data = input.data;

    const tournament = await prisma.tournament.findUnique({
      where: { id: data.tournamentId },
      select: { id: true, status: true },
    });
    if (!tournament) return fail(res, 404, "NOT_FOUND", "Tournament not found.");
    if (["COMPLETED", "CANCELLED"].includes(tournament.status)) {
      return fail(res, 409, "TOURNAMENT_CLOSED", "This tournament is closed.");
    }

    const existing = await prisma.team.findUnique({
      where: {
        tournamentId_name: {
          tournamentId: data.tournamentId,
          name: data.name,
        },
      },
      select: { id: true },
    });
    if (existing) {
      return fail(res, 409, "DUPLICATE_TEAM", "A team with this name already exists.");
    }

    const team = await prisma.team.create({
      data: {
        tournamentId: data.tournamentId,
        name: data.name,
        shortName: data.shortName || null,
        colorHex: data.colorHex,
        captainPlayerId: data.captainPlayerId ?? null,
        viceCaptainPlayerId: data.viceCaptainPlayerId ?? null,
      },
      include: teamInclude,
    });

    await recordAudit(req, "TEAM_CREATE", "Team", team.id, { after: team });
    return res.status(201).json(team);
  } catch (error) {
    next(error);
  }
});

/** PATCH /api/v1/admin/teams/:id */
teamsRouter.patch("/:id", async (req, res, next) => {
  try {
    const input = updateTeamSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);

    const existing = await prisma.team.findUnique({ where: { id: req.params.id } });
    if (!existing) return fail(res, 404, "NOT_FOUND", "Team not found.");

    const data = input.data;
    for (const [label, playerId] of [
      ["captain", data.captainPlayerId],
      ["vice-captain", data.viceCaptainPlayerId],
    ] as const) {
      if (!playerId) continue;
      const membership = await prisma.teamMembership.findFirst({
        where: { teamId: existing.id, playerId, leftAt: null },
        select: { id: true },
      });
      if (!membership) {
        return fail(
          res,
          400,
          "INVALID_INPUT",
          `The ${label} must be an active member of this squad.`,
        );
      }
    }

    if (data.name && data.name !== existing.name) {
      const duplicate = await prisma.team.findUnique({
        where: {
          tournamentId_name: {
            tournamentId: existing.tournamentId,
            name: data.name,
          },
        },
        select: { id: true },
      });
      if (duplicate) {
        return fail(res, 409, "DUPLICATE_TEAM", "A team with this name already exists.");
      }
    }

    const team = await prisma.team.update({
      where: { id: existing.id },
      data: {
        ...data,
        shortName: data.shortName === undefined ? undefined : data.shortName || null,
      },
      include: teamInclude,
    });

    await recordAudit(req, "TEAM_UPDATE", "Team", team.id, {
      before: existing,
      after: team,
    });
    return res.json(team);
  } catch (error) {
    next(error);
  }
});

/** POST /api/v1/admin/teams/:id/members */
teamsRouter.post("/:id/members", async (req, res, next) => {
  try {
    const input = memberSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);

    const team = await prisma.team.findUnique({
      where: { id: req.params.id },
      include: {
        tournament: { select: { maxSquadSize: true, status: true } },
        memberships: { where: { leftAt: null }, select: { id: true } },
      },
    });
    if (!team) return fail(res, 404, "NOT_FOUND", "Team not found.");

    const player = await prisma.player.findUnique({
      where: { id: input.data.playerId },
      select: {
        id: true,
        isActive: true,
        mergedIntoId: true,
        firstName: true,
        lastName: true,
        displayName: true,
      },
    });
    if (!player) return fail(res, 404, "NOT_FOUND", "Player not found.");
    if (!player.isActive || player.mergedIntoId) {
      return fail(res, 409, "PLAYER_INACTIVE", "This player is not active.");
    }

    if (team.memberships.length >= team.tournament.maxSquadSize) {
      return fail(
        res,
        409,
        "SQUAD_FULL",
        `The squad is limited to ${team.tournament.maxSquadSize} players.`,
      );
    }

    const activeElsewhere = await prisma.teamMembership.findFirst({
      where: {
        tournamentId: team.tournamentId,
        playerId: player.id,
        leftAt: null,
        teamId: { not: team.id },
      },
      include: { team: { select: { name: true } } },
    });
    if (activeElsewhere) {
      const playerName =
        player.displayName || `${player.firstName} ${player.lastName}`;
      return fail(
        res,
        409,
        "PLAYER_IN_SQUAD",
        `${playerName} is already in ${activeElsewhere.team.name}.`,
      );
    }

    const previous = await prisma.teamMembership.findUnique({
      where: { teamId_playerId: { teamId: team.id, playerId: player.id } },
    });

    const membership = previous
      ? await prisma.teamMembership.update({
          where: { id: previous.id },
          data: { leftAt: null, joinedAt: new Date(), reason: null },
        })
      : await prisma.teamMembership.create({
          data: {
            teamId: team.id,
            tournamentId: team.tournamentId,
            playerId: player.id,
          },
        });

    await recordAudit(req, "TEAM_MEMBER_ADD", "Team", team.id, {
      after: { playerId: player.id },
    });
    return res.status(201).json(membership);
  } catch (error) {
    next(error);
  }
});

/** DELETE /api/v1/admin/teams/:id/members/:playerId */
teamsRouter.delete("/:id/members/:playerId", async (req, res, next) => {
  try {
    const team = await prisma.team.findUnique({ where: { id: req.params.id } });
    if (!team) return fail(res, 404, "NOT_FOUND", "Team not found.");

    const membership = await prisma.teamMembership.findUnique({
      where: {
        teamId_playerId: {
          teamId: team.id,
          playerId: req.params.playerId,
        },
      },
    });
    if (!membership || membership.leftAt) {
      return fail(res, 404, "NOT_FOUND", "This player is not in the squad.");
    }

    await prisma.$transaction([
      prisma.teamMembership.update({
        where: { id: membership.id },
        data: { leftAt: new Date(), reason: "Removed from squad by admin." },
      }),
      prisma.team.update({
        where: { id: team.id },
        data: {
          captainPlayerId:
            team.captainPlayerId === req.params.playerId ? null : undefined,
          viceCaptainPlayerId:
            team.viceCaptainPlayerId === req.params.playerId ? null : undefined,
        },
      }),
    ]);

    await recordAudit(req, "TEAM_MEMBER_REMOVE", "Team", team.id, {
      before: { playerId: req.params.playerId },
    });
    return res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

/** DELETE /api/v1/admin/teams/:id */
teamsRouter.delete("/:id", async (req, res, next) => {
  try {
    const team = await prisma.team.findUnique({
      where: { id: req.params.id },
      include: {
        _count: { select: { matchesAsTeamA: true, matchesAsTeamB: true } },
      },
    });
    if (!team) return fail(res, 404, "NOT_FOUND", "Team not found.");
    if (team._count.matchesAsTeamA + team._count.matchesAsTeamB > 0) {
      return fail(
        res,
        409,
        "TEAM_IN_USE",
        "This team is used by a match and cannot be deleted.",
      );
    }

    await prisma.team.delete({ where: { id: team.id } });
    await recordAudit(req, "TEAM_DELETE", "Team", team.id, { before: team });
    return res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
