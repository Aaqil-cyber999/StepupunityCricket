import { Router } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { fail, invalidInput, recordAudit } from "./shared.js";

export const groupsRouter = Router();

const groupInclude = {
  teams: {
    orderBy: { team: { name: "asc" } },
    include: {
      team: {
        select: { id: true, name: true, shortName: true, colorHex: true },
      },
    },
  },
  matches: {
    orderBy: [{ scheduledAt: "asc" }],
    select: {
      id: true,
      status: true,
      round: true,
      scheduledAt: true,
      venue: true,
      teamA: { select: { id: true, name: true, colorHex: true } },
      teamB: { select: { id: true, name: true, colorHex: true } },
    },
  },
  _count: { select: { matches: true } },
} satisfies Prisma.TournamentGroupInclude;

const generateGroupsSchema = z.object({
  tournamentId: z.string().min(1),
  groupCount: z.number().int().min(1).max(16),
  createFixtures: z.boolean().optional().default(false),
  startAt: z.coerce.date().optional(),
  intervalMinutes: z.number().int().min(15).max(10080).optional().default(60),
  venue: z.string().trim().max(160).optional().nullable(),
});

const generateFixturesSchema = z.object({
  tournamentId: z.string().min(1),
  startAt: z.coerce.date().optional(),
  intervalMinutes: z.number().int().min(15).max(10080).optional().default(60),
  venue: z.string().trim().max(160).optional().nullable(),
});

const groupName = (index: number) => `Group ${String.fromCharCode(65 + index)}`;

/**
 * Circle-method round robin. Returns rounds of [teamA, teamB] pairs so every
 * team plays every other team exactly once.
 */
function roundRobin(teamIds: string[]): Array<Array<[string, string]>> {
  const slots: Array<string | null> = [...teamIds];
  if (slots.length % 2 === 1) slots.push(null);

  const rounds: Array<Array<[string, string]>> = [];
  const half = slots.length / 2;

  for (let round = 0; round < slots.length - 1; round += 1) {
    const pairs: Array<[string, string]> = [];
    for (let index = 0; index < half; index += 1) {
      const teamA = slots[index];
      const teamB = slots[slots.length - 1 - index];
      if (teamA && teamB) pairs.push([teamA, teamB]);
    }
    rounds.push(pairs);

    // Keep the first slot fixed and rotate the rest one position clockwise.
    const rotating = slots.splice(1);
    rotating.unshift(rotating.pop()!);
    slots.splice(1, 0, ...rotating);
  }

  return rounds;
}

interface PlannedFixture {
  groupId: string;
  round: number;
  teamAId: string;
  teamBId: string;
}

function planFixtures(
  groups: Array<{ id: string; teams: Array<{ teamId: string }> }>,
): PlannedFixture[] {
  const fixtures: PlannedFixture[] = [];

  for (const group of groups) {
    const teamIds = group.teams.map((entry) => entry.teamId);
    const rounds = roundRobin(teamIds);
    rounds.forEach((pairs, roundIndex) => {
      for (const [teamAId, teamBId] of pairs) {
        fixtures.push({ groupId: group.id, round: roundIndex + 1, teamAId, teamBId });
      }
    });
  }

  return fixtures;
}

/** GET /api/v1/admin/groups?tournamentId= */
groupsRouter.get("/", async (req, res, next) => {
  try {
    const tournamentId =
      typeof req.query.tournamentId === "string" ? req.query.tournamentId : undefined;
    if (!tournamentId) {
      return fail(res, 400, "INVALID_INPUT", "Choose a tournament first.");
    }

    const groups = await prisma.tournamentGroup.findMany({
      where: { tournamentId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: groupInclude,
    });

    res.set("Cache-Control", "no-store");
    return res.json({
      items: groups.map((group) => ({
        id: group.id,
        name: group.name,
        sortOrder: group.sortOrder,
        matchCount: group._count.matches,
        teams: group.teams.map((entry) => entry.team),
        matches: group.matches,
      })),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/admin/groups/generate
 *
 * Splits the tournament's teams into the requested number of groups (as evenly
 * as possible) and optionally creates a round-robin fixture list per group.
 */
groupsRouter.post("/generate", async (req, res, next) => {
  try {
    const input = generateGroupsSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);
    const data = input.data;

    const tournament = await prisma.tournament.findUnique({
      where: { id: data.tournamentId },
      select: {
        id: true,
        name: true,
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
      where: { tournamentId: tournament.id },
      orderBy: [{ createdAt: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    });

    const groupCount = data.groupCount;
    if (teams.length < groupCount * 2) {
      return fail(
        res,
        400,
        "NOT_ENOUGH_TEAMS",
        `${groupCount} groups need at least ${groupCount * 2} teams. This tournament has ${teams.length}.`,
      );
    }

    const existingGroupFixtures = await prisma.match.count({
      where: { tournamentId: tournament.id, groupId: { not: null } },
    });
    if (existingGroupFixtures > 0) {
      return fail(
        res,
        409,
        "GROUP_FIXTURES_EXIST",
        "Group-stage fixtures already exist. Delete those fixtures before regenerating the groups.",
      );
    }

    const scheduledAt = data.startAt ?? new Date();
    const venue = data.venue || null;

    const result = await prisma.$transaction(async (tx) => {
      await tx.tournamentGroup.deleteMany({ where: { tournamentId: tournament.id } });

      const groups: Array<{ id: string; name: string }> = [];
      for (let index = 0; index < groupCount; index += 1) {
        const group = await tx.tournamentGroup.create({
          data: {
            tournamentId: tournament.id,
            name: groupName(index),
            sortOrder: index,
          },
        });
        groups.push(group);
      }

      // Round-robin allocation keeps group sizes within one team of each other.
      await tx.groupTeam.createMany({
        data: teams.map((team, index) => ({
          groupId: groups[index % groupCount]!.id,
          teamId: team.id,
        })),
      });

      let matchCount = 0;
      if (data.createFixtures) {
        const memberships = await tx.groupTeam.findMany({
          where: { groupId: { in: groups.map((group) => group.id) } },
          orderBy: { createdAt: "asc" },
          select: { groupId: true, teamId: true },
        });

        const fixtures = planFixtures(
          groups.map((group) => ({
            id: group.id,
            teams: memberships.filter((entry) => entry.groupId === group.id),
          })),
        );

        for (const [index, fixture] of fixtures.entries()) {
          await tx.match.create({
            data: {
              tournamentId: tournament.id,
              groupId: fixture.groupId,
              stage: "LEAGUE",
              round: fixture.round,
              teamAId: fixture.teamAId,
              teamBId: fixture.teamBId,
              scheduledAt: new Date(
                scheduledAt.getTime() + index * data.intervalMinutes * 60_000,
              ),
              venue,
              oversPerInnings: tournament.oversPerInnings,
              playersPerSide: tournament.playersPerSide,
            },
          });
        }
        matchCount = fixtures.length;
      }

      return { groups, matchCount };
    });

    await recordAudit(req, "GROUPS_GENERATE", "Tournament", tournament.id, {
      after: {
        groupCount,
        createFixtures: data.createFixtures,
        matchCount: result.matchCount,
      },
    });

    const items = await prisma.tournamentGroup.findMany({
      where: { tournamentId: tournament.id },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: groupInclude,
    });

    return res.status(201).json({
      items: items.map((group) => ({
        id: group.id,
        name: group.name,
        sortOrder: group.sortOrder,
        matchCount: group._count.matches,
        teams: group.teams.map((entry) => entry.team),
        matches: group.matches,
      })),
      matchCount: result.matchCount,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/admin/groups/fixtures
 *
 * Creates the round-robin fixture list for groups that were set up without
 * fixtures. Refuses to run twice so matches are never duplicated.
 */
groupsRouter.post("/fixtures", async (req, res, next) => {
  try {
    const input = generateFixturesSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);
    const data = input.data;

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

    const groups = await prisma.tournamentGroup.findMany({
      where: { tournamentId: tournament.id },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        teams: { select: { teamId: true } },
        _count: { select: { matches: true } },
      },
    });
    if (groups.length === 0) {
      return fail(res, 400, "NO_GROUPS", "Create groups before generating fixtures.");
    }
    if (groups.some((group) => group.teams.length < 2)) {
      return fail(
        res,
        400,
        "GROUP_TOO_SMALL",
        "Every group needs at least two teams before fixtures can be generated.",
      );
    }

    const existing = groups.reduce((total, group) => total + group._count.matches, 0);
    if (existing > 0) {
      return fail(
        res,
        409,
        "GROUP_FIXTURES_EXIST",
        "Group-stage fixtures already exist for this tournament.",
      );
    }

    const fixtures = planFixtures(
      groups.map((group) => ({ id: group.id, teams: group.teams })),
    );
    const scheduledAt = data.startAt ?? new Date();
    const venue = data.venue || null;

    await prisma.$transaction(
      fixtures.map((fixture, index) =>
        prisma.match.create({
          data: {
            tournamentId: tournament.id,
            groupId: fixture.groupId,
            stage: "LEAGUE",
            round: fixture.round,
            teamAId: fixture.teamAId,
            teamBId: fixture.teamBId,
            scheduledAt: new Date(
              scheduledAt.getTime() + index * data.intervalMinutes * 60_000,
            ),
            venue,
            oversPerInnings: tournament.oversPerInnings,
            playersPerSide: tournament.playersPerSide,
          },
        }),
      ),
    );

    await recordAudit(req, "GROUP_FIXTURES_GENERATE", "Tournament", tournament.id, {
      after: { matchCount: fixtures.length },
    });

    return res.status(201).json({ matchCount: fixtures.length });
  } catch (error) {
    next(error);
  }
});

/** DELETE /api/v1/admin/groups/:id */
groupsRouter.delete("/:id", async (req, res, next) => {
  try {
    const group = await prisma.tournamentGroup.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { matches: true } } },
    });
    if (!group) return fail(res, 404, "NOT_FOUND", "Group not found.");
    if (group._count.matches > 0) {
      return fail(
        res,
        409,
        "GROUP_HAS_MATCHES",
        "This group has fixtures. Delete the fixtures before removing the group.",
      );
    }

    await prisma.tournamentGroup.delete({ where: { id: group.id } });
    await recordAudit(req, "GROUP_DELETE", "TournamentGroup", group.id, {
      before: group,
    });
    return res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
