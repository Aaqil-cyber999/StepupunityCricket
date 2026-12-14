import { Router } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import {
  buildFirstRound,
  computeStandings,
  knockoutStages,
  pairKnockoutWinners,
  selectQualifiers,
} from "@stepup/shared";
import type {
  GroupStandingGroup,
  KnockoutQualifier,
  MatchStage,
  StandingsConfig,
  StandingsMatchFact,
} from "@stepup/shared";
import { prisma } from "../../lib/prisma.js";
import { loadSystemSettings, toStandingsMatchFact } from "../../lib/standings.js";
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
  shuffle: z.boolean().optional().default(false),
  groupNames: z.array(z.string().trim().max(60)).max(16).optional(),
  startAt: z.coerce.date().optional(),
  intervalMinutes: z.number().int().min(15).max(10080).optional().default(60),
  venue: z.string().trim().max(160).optional().nullable(),
});

const renameGroupSchema = z.object({
  name: z.string().trim().min(1).max(60),
});

const moveTeamSchema = z.object({
  teamId: z.string().min(1),
  groupId: z.string().min(1),
});

/** Fisher-Yates shuffle that returns a new array. */
function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap]!, copy[index]!];
  }
  return copy;
}

/** Uses the admin's custom names where given, falling back to Group A, B, … */
function resolveGroupNames(count: number, custom?: string[]): string[] {
  const used = new Set<string>();
  const names: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const wanted = custom?.[index]?.trim();
    let name = wanted && !used.has(wanted.toLowerCase()) ? wanted : groupName(index);
    let suffix = 2;
    while (used.has(name.toLowerCase())) {
      name = `${groupName(index)} ${suffix}`;
      suffix += 1;
    }
    used.add(name.toLowerCase());
    names.push(name);
  }
  return names;
}

const generateFixturesSchema = z.object({
  tournamentId: z.string().min(1),
  startAt: z.coerce.date().optional(),
  intervalMinutes: z.number().int().min(15).max(10080).optional().default(60),
  venue: z.string().trim().max(160).optional().nullable(),
});

const generateKnockoutSchema = z.object({
  tournamentId: z.string().min(1),
  startAt: z.coerce.date().optional(),
  intervalMinutes: z.number().int().min(15).max(10080).optional().default(60),
  venue: z.string().trim().max(160).optional().nullable(),
});

/** Statuses that mean a fixture no longer needs to be played. */
const finishedMatchStatuses = new Set([
  "COMPLETED",
  "NO_RESULT",
  "ABANDONED",
  "CANCELLED",
]);

const knockoutMatchSelect = {
  id: true,
  stage: true,
  bracketSlot: true,
  status: true,
  scheduledAt: true,
  venue: true,
  resultType: true,
  winnerTeamId: true,
  teamA: { select: { id: true, name: true, colorHex: true } },
  teamB: { select: { id: true, name: true, colorHex: true } },
  winner: { select: { id: true, name: true } },
} satisfies Prisma.MatchSelect;

type KnockoutMatchRow = Prisma.MatchGetPayload<{ select: typeof knockoutMatchSelect }>;

const knockoutStageName = (stage: MatchStage): string => {
  switch (stage) {
    case "ROUND_OF_16":
      return "round of 16";
    case "QUARTER":
      return "quarter-finals";
    case "SEMI":
      return "semi-finals";
    case "FINAL":
      return "final";
    default:
      return "knockout round";
  }
};

interface KnockoutContext {
  tournament: {
    id: string;
    name: string;
    status: string;
    knockoutTeams: number;
    oversPerInnings: number;
    playersPerSide: number;
  };
  groupStage: { total: number; finished: number; ready: boolean };
  groupTables: GroupStandingGroup[];
  qualifiers: KnockoutQualifier[];
  rounds: Array<{ stage: MatchStage; matches: KnockoutMatchRow[] }>;
  nextStage: MatchStage | null;
  canCreate: boolean;
  message: string | null;
  firstRound: Array<{
    slot: number;
    teamA: { id: string; name: string; colorHex?: string; groupName: string; position: number };
    teamB: { id: string; name: string; colorHex?: string; groupName: string; position: number };
  }>;
}

/**
 * Build the full knockout picture for a tournament: current group tables,
 * qualifiers, existing rounds and whichever round can be created next.
 */
async function loadKnockoutContext(tournamentId: string): Promise<KnockoutContext | null> {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    select: {
      id: true,
      name: true,
      status: true,
      knockoutTeams: true,
      oversPerInnings: true,
      playersPerSide: true,
      pointsForWin: true,
      pointsForTie: true,
      pointsForNoResult: true,
    },
  });
  if (!tournament) return null;

  const settings = await loadSystemSettings();
  const cfg: StandingsConfig = {
    pointsForWin: tournament.pointsForWin,
    pointsForTie: tournament.pointsForTie,
    pointsForNoResult: tournament.pointsForNoResult,
    nrrEnabled: settings.nrrEnabled,
    countTiedMatchesAsPlayed: settings.countTiedMatchesAsPlayed,
    countNoResultMatchesAsPlayed: settings.countNoResultMatchesAsPlayed,
    playersPerSide: tournament.playersPerSide,
    oversPerInnings: tournament.oversPerInnings,
    ballsPerOver: settings.ballsPerOver,
  };

  const groups = await prisma.tournamentGroup.findMany({
    where: { tournamentId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      teams: {
        orderBy: { team: { name: "asc" } },
        include: {
          team: { select: { id: true, name: true, colorHex: true } },
        },
      },
    },
  });

  const groupMatches = await prisma.match.findMany({
    where: { tournamentId, groupId: { not: null } },
    select: {
      id: true,
      groupId: true,
      status: true,
      resultType: true,
      winnerTeamId: true,
      teamAId: true,
      teamBId: true,
      draftData: true,
      teamA: { select: { name: true } },
      teamB: { select: { name: true } },
      innings: {
        select: {
          battingTeamId: true,
          runs: true,
          wickets: true,
          legalBalls: true,
          ballsUnknown: true,
        },
      },
    },
  });

  const groupTables: GroupStandingGroup[] = groups.map((group) => {
    const members = group.teams.map((entry) => entry.team);
    const names = Object.fromEntries(members.map((team) => [team.id, team.name]));
    const colors = new Map(members.map((team) => [team.id, team.colorHex]));

    const facts: StandingsMatchFact[] = groupMatches
      .filter((match) => match.groupId === group.id)
      .map((match) => toStandingsMatchFact(match));

    const rows = computeStandings(
      facts,
      members.map((team) => team.id),
      cfg,
      names,
    );

    return {
      groupId: group.id,
      groupName: group.name,
      teams: rows.map((row) => ({
        teamId: row.teamId,
        teamName: names[row.teamId] ?? "Team",
        colorHex: colors.get(row.teamId),
        points: row.points,
        wins: row.won,
        nrr: row.nrr,
      })),
    };
  });

  const total = groupMatches.length;
  const finished = groupMatches.filter((match) =>
    finishedMatchStatuses.has(match.status),
  ).length;
  const groupStageReady = total > 0 && finished === total;

  const size = tournament.knockoutTeams;
  const stages = knockoutStages(size);
  const qualifiers = selectQualifiers(groupTables, size);

  const knockoutMatches =
    stages.length === 0
      ? []
      : await prisma.match.findMany({
          where: { tournamentId, bracketSlot: { not: null } },
          select: knockoutMatchSelect,
          orderBy: [{ bracketSlot: "asc" }],
        });

  const rounds = stages
    .map((stage) => ({
      stage,
      matches: knockoutMatches
        .filter((match) => match.stage === stage)
        .sort((a, b) => (a.bracketSlot ?? 0) - (b.bracketSlot ?? 0)),
    }))
    .filter((round) => round.matches.length > 0);

  let nextStage: MatchStage | null = null;
  let canCreate = false;
  let message: string | null = null;

  if (size === 0) {
    message = "This tournament is group-stage only.";
  } else if (rounds.length === 0) {
    nextStage = stages[0] ?? null;
    if (!groupStageReady) {
      message =
        total === 0
          ? "Create the group fixtures first. The knockout draw opens when every group match is finished."
          : `Finish the remaining group matches first (${finished} of ${total} done).`;
    } else if (!nextStage) {
      message = "Choose a knockout stage for this tournament first.";
    } else if (qualifiers.length < size) {
      message = `This bracket needs ${size} teams, but only ${qualifiers.length} can qualify from the groups. Add more groups or choose a smaller bracket.`;
    } else {
      canCreate = true;
      message = `Every group match is finished. The ${knockoutStageName(nextStage)} is ready to be created.`;
    }
  } else {
    const lastRound = rounds[rounds.length - 1]!;
    const lastIndex = stages.indexOf(lastRound.stage);
    const unfinished = lastRound.matches.filter(
      (match) => !finishedMatchStatuses.has(match.status),
    );
    const withoutWinner = lastRound.matches.filter(
      (match) =>
        finishedMatchStatuses.has(match.status) && !match.winnerTeamId,
    );

    if (lastRound.stage === "FINAL") {
      const champion = lastRound.matches[0]?.winner?.name ?? null;
      message = champion
        ? `The knockout stage is complete. ${champion} won the final.`
        : "The final is finished. Record the winner to close the knockout stage.";
    } else if (unfinished.length > 0) {
      message = `Finish the ${knockoutStageName(lastRound.stage)} first (${lastRound.matches.length - unfinished.length} of ${lastRound.matches.length} done).`;
    } else if (withoutWinner.length > 0) {
      message =
        "Record a winner for every knockout match before creating the next round.";
    } else {
      nextStage = stages[lastIndex + 1] ?? null;
      canCreate = Boolean(nextStage);
      message = nextStage
        ? `The ${knockoutStageName(lastRound.stage)} is complete. The ${knockoutStageName(nextStage)} is ready to be created.`
        : "The knockout stage is complete.";
    }
  }

  const firstRound =
    rounds.length === 0 && qualifiers.length >= size && size > 0
      ? buildFirstRound(qualifiers, size).map((pair) => ({
          slot: pair.slot,
          teamA: {
            id: pair.teamA.teamId,
            name: pair.teamA.teamName,
            colorHex: pair.teamA.colorHex,
            groupName: pair.teamA.groupName,
            position: pair.teamA.position,
          },
          teamB: {
            id: pair.teamB.teamId,
            name: pair.teamB.teamName,
            colorHex: pair.teamB.colorHex,
            groupName: pair.teamB.groupName,
            position: pair.teamB.position,
          },
        }))
      : [];

  return {
    tournament: {
      id: tournament.id,
      name: tournament.name,
      status: tournament.status,
      knockoutTeams: tournament.knockoutTeams,
      oversPerInnings: tournament.oversPerInnings,
      playersPerSide: tournament.playersPerSide,
    },
    groupStage: { total, finished, ready: groupStageReady },
    groupTables,
    qualifiers,
    rounds,
    nextStage,
    canCreate,
    message,
    firstRound,
  };
}

async function knockoutMatchCount(tournamentId: string): Promise<number> {
  return prisma.match.count({
    where: { tournamentId, bracketSlot: { not: null } },
  });
}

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

    if ((await knockoutMatchCount(tournament.id)) > 0) {
      return fail(
        res,
        409,
        "KNOCKOUT_FIXTURES_EXIST",
        "Knockout fixtures already exist. Delete them before regenerating the groups.",
      );
    }

    const teams = await prisma.team.findMany({
      where: { tournamentId: tournament.id },
      orderBy: [{ createdAt: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }).then((rows) => (data.shuffle ? shuffled(rows) : rows));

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
      const names = resolveGroupNames(groupCount, data.groupNames);
      for (let index = 0; index < groupCount; index += 1) {
        const group = await tx.tournamentGroup.create({
          data: {
            tournamentId: tournament.id,
            name: names[index]!,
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

    if ((await knockoutMatchCount(tournament.id)) > 0) {
      return fail(
        res,
        409,
        "KNOCKOUT_FIXTURES_EXIST",
        "Knockout fixtures already exist. Delete them before adding group fixtures.",
      );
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

/** GET /api/v1/admin/groups/knockout?tournamentId= */
groupsRouter.get("/knockout", async (req, res, next) => {
  try {
    const tournamentId =
      typeof req.query.tournamentId === "string" ? req.query.tournamentId : undefined;
    if (!tournamentId) {
      return fail(res, 400, "INVALID_INPUT", "Choose a tournament first.");
    }

    const context = await loadKnockoutContext(tournamentId);
    if (!context) return fail(res, 404, "NOT_FOUND", "Tournament not found.");

    res.set("Cache-Control", "no-store");
    return res.json({
      enabled: context.tournament.knockoutTeams > 0,
      size: context.tournament.knockoutTeams,
      stages: knockoutStages(context.tournament.knockoutTeams),
      groupStage: context.groupStage,
      groups: context.groupTables,
      qualifiers: context.qualifiers,
      rounds: context.rounds,
      nextStage: context.nextStage,
      canCreate: context.canCreate,
      message: context.message,
      firstRound: context.firstRound,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/admin/groups/knockout
 *
 * Creates the next knockout round. The first round is drawn from the group
 * tables; later rounds are built from the winners of the previous round.
 */
groupsRouter.post("/knockout", async (req, res, next) => {
  try {
    const input = generateKnockoutSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);
    const data = input.data;

    const context = await loadKnockoutContext(data.tournamentId);
    if (!context) return fail(res, 404, "NOT_FOUND", "Tournament not found.");
    if (["COMPLETED", "CANCELLED"].includes(context.tournament.status)) {
      return fail(res, 409, "TOURNAMENT_CLOSED", "This tournament is closed.");
    }
    if (context.tournament.knockoutTeams === 0) {
      return fail(
        res,
        400,
        "NO_KNOCKOUT_STAGE",
        "This tournament does not have a knockout stage.",
      );
    }
    if (!context.nextStage || !context.canCreate) {
      return fail(
        res,
        409,
        "KNOCKOUT_NOT_READY",
        context.message ?? "The next knockout round is not ready yet.",
      );
    }

    const nextStage = context.nextStage;
    const size = context.tournament.knockoutTeams;
    const pairings =
      context.rounds.length === 0
        ? buildFirstRound(context.qualifiers, size).map((pair) => ({
            slot: pair.slot,
            teamAId: pair.teamAId,
            teamBId: pair.teamBId,
          }))
        : pairKnockoutWinners(
            context.rounds[context.rounds.length - 1]!.matches.map((match) => ({
              bracketSlot: match.bracketSlot,
              winnerTeamId: match.winnerTeamId,
            })),
          );

    if (pairings.length === 0) {
      return fail(
        res,
        409,
        "KNOCKOUT_NOT_READY",
        "Record a winner for every match in the previous round first.",
      );
    }

    const existing = await prisma.match.count({
      where: {
        tournamentId: context.tournament.id,
        stage: nextStage,
        bracketSlot: { not: null },
      },
    });
    if (existing > 0) {
      return fail(
        res,
        409,
        "KNOCKOUT_ROUND_EXISTS",
        "This knockout round has already been created.",
      );
    }

    const scheduledAt = data.startAt ?? new Date();
    const venue = data.venue || null;

    const created = await prisma.$transaction(
      pairings.map((pair, index) =>
        prisma.match.create({
          data: {
            tournamentId: context.tournament.id,
            groupId: null,
            stage: nextStage,
            bracketSlot: pair.slot,
            round: null,
            teamAId: pair.teamAId,
            teamBId: pair.teamBId,
            scheduledAt: new Date(
              scheduledAt.getTime() + index * data.intervalMinutes * 60_000,
            ),
            venue,
            oversPerInnings: context.tournament.oversPerInnings,
            playersPerSide: context.tournament.playersPerSide,
          },
          select: { id: true },
        }),
      ),
    );

    const items = await prisma.match.findMany({
      where: { id: { in: created.map((match) => match.id) } },
      select: knockoutMatchSelect,
      orderBy: [{ bracketSlot: "asc" }],
    });

    await recordAudit(req, "KNOCKOUT_GENERATE", "Tournament", context.tournament.id, {
      after: { stage: nextStage, matchCount: items.length },
    });

    return res.status(201).json({
      stage: nextStage,
      matchCount: items.length,
      items,
    });
  } catch (error) {
    next(error);
  }
});

/** PATCH /api/v1/admin/groups/:id — rename a group. */
groupsRouter.patch("/:id", async (req, res, next) => {
  try {
    const input = renameGroupSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);

    const group = await prisma.tournamentGroup.findUnique({ where: { id: req.params.id } });
    if (!group) return fail(res, 404, "NOT_FOUND", "Group not found.");

    const clash = await prisma.tournamentGroup.findFirst({
      where: {
        tournamentId: group.tournamentId,
        id: { not: group.id },
        name: { equals: input.data.name, mode: "insensitive" },
      },
      select: { id: true },
    });
    if (clash) {
      return fail(res, 409, "DUPLICATE_GROUP", "Another group already uses that name.");
    }

    const updated = await prisma.tournamentGroup.update({
      where: { id: group.id },
      data: { name: input.data.name },
    });
    await recordAudit(req, "GROUP_RENAME", "TournamentGroup", group.id, {
      before: { name: group.name },
      after: { name: updated.name },
    });
    return res.json({ ok: true, group: { id: updated.id, name: updated.name } });
  } catch (error) {
    next(error);
  }
});

/** POST /api/v1/admin/groups/move-team — move (or assign) a team into a group. */
groupsRouter.post("/move-team", async (req, res, next) => {
  try {
    const input = moveTeamSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);
    const { teamId, groupId } = input.data;

    const target = await prisma.tournamentGroup.findUnique({
      where: { id: groupId },
      include: { _count: { select: { matches: true } } },
    });
    if (!target) return fail(res, 404, "NOT_FOUND", "Group not found.");

    const team = await prisma.team.findUnique({
      where: { id: teamId },
      select: { id: true, name: true, tournamentId: true },
    });
    if (!team || team.tournamentId !== target.tournamentId) {
      return fail(res, 400, "INVALID_TEAM", "That team is not part of this tournament.");
    }

    const current = await prisma.groupTeam.findUnique({
      where: { teamId },
      include: { group: { include: { _count: { select: { matches: true } } } } },
    });
    if (current?.groupId === groupId) return res.json({ ok: true });

    if (target._count.matches > 0 || (current && current.group._count.matches > 0)) {
      return fail(
        res,
        409,
        "GROUP_HAS_MATCHES",
        "Group fixtures already exist. Delete them before moving teams between groups.",
      );
    }

    if (current) {
      await prisma.groupTeam.update({ where: { teamId }, data: { groupId } });
    } else {
      await prisma.groupTeam.create({ data: { teamId, groupId } });
    }
    await recordAudit(req, "GROUP_MOVE_TEAM", "Team", teamId, {
      before: { groupId: current?.groupId ?? null },
      after: { groupId },
    });
    return res.json({ ok: true });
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
