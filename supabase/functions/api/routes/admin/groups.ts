import { Hono } from "hono";
import { and, asc, eq, ilike, inArray, isNotNull, ne } from "drizzle-orm";
import { z } from "zod";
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
import { db, schema } from "../../lib/db/client.ts";
import type { AppVariables } from "../../lib/requireAdmin.ts";
import { loadSystemSettings, toStandingsMatchFact } from "../../lib/standings.ts";
import { fail, invalidInput, recordAudit } from "./shared.ts";

export const groupsRouter = new Hono<{ Variables: AppVariables }>();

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
    const fallback = `Group ${String.fromCharCode(65 + index)}`;
    const wanted = custom?.[index]?.trim();
    let name = wanted && !used.has(wanted.toLowerCase()) ? wanted : fallback;
    let suffix = 2;
    while (used.has(name.toLowerCase())) {
      name = `${fallback} ${suffix}`;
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

const finishedMatchStatuses = new Set([
  "COMPLETED",
  "NO_RESULT",
  "ABANDONED",
  "CANCELLED",
]);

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

interface KnockoutMatchRow {
  id: string;
  stage: MatchStage;
  bracketSlot: number | null;
  status: string;
  scheduledAt: string;
  venue: string | null;
  resultType: string | null;
  winnerTeamId: string | null;
  teamA: { id: string; name: string; colorHex: string };
  teamB: { id: string; name: string; colorHex: string };
  winner: { id: string; name: string } | null;
}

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
    teamA: {
      id: string;
      name: string;
      colorHex?: string;
      groupName: string;
      position: number;
    };
    teamB: {
      id: string;
      name: string;
      colorHex?: string;
      groupName: string;
      position: number;
    };
  }>;
}

async function loadGroupsForTournament(tournamentId: string) {
  const rows = await db.query.tournamentGroups.findMany({
    where: eq(schema.tournamentGroups.tournamentId, tournamentId),
    orderBy: [
      asc(schema.tournamentGroups.sortOrder),
      asc(schema.tournamentGroups.name),
    ],
    with: {
      groupTeams: {
        with: {
          team: {
            columns: { id: true, name: true, shortName: true, colorHex: true },
          },
        },
      },
      matches: {
        orderBy: [asc(schema.matches.scheduledAt)],
        columns: {
          id: true,
          status: true,
          round: true,
          scheduledAt: true,
          venue: true,
        },
        with: {
          team_teamAId: { columns: { id: true, name: true, colorHex: true } },
          team_teamBId: { columns: { id: true, name: true, colorHex: true } },
        },
      },
    },
  });

  return rows.map((group) => ({
    id: group.id,
    name: group.name,
    sortOrder: group.sortOrder,
    matchCount: group.matches.length,
    teams: group.groupTeams
      .map((entry) => entry.team)
      .sort((a, b) => a.name.localeCompare(b.name)),
    matches: group.matches.map((m) => ({
      id: m.id,
      status: m.status,
      round: m.round,
      scheduledAt: m.scheduledAt,
      venue: m.venue,
      teamA: m.team_teamAId,
      teamB: m.team_teamBId,
    })),
  }));
}

async function loadKnockoutMatchesByIds(ids: string[]): Promise<KnockoutMatchRow[]> {
  if (ids.length === 0) return [];
  const rows = await db.query.matches.findMany({
    where: inArray(schema.matches.id, ids),
    orderBy: [asc(schema.matches.bracketSlot)],
    columns: {
      id: true,
      stage: true,
      bracketSlot: true,
      status: true,
      scheduledAt: true,
      venue: true,
      resultType: true,
      winnerTeamId: true,
    },
    with: {
      team_teamAId: { columns: { id: true, name: true, colorHex: true } },
      team_teamBId: { columns: { id: true, name: true, colorHex: true } },
      team_winnerTeamId: { columns: { id: true, name: true } },
    },
  });

  return rows.map((m) => ({
    id: m.id,
    stage: m.stage as MatchStage,
    bracketSlot: m.bracketSlot,
    status: m.status,
    scheduledAt: m.scheduledAt,
    venue: m.venue,
    resultType: m.resultType,
    winnerTeamId: m.winnerTeamId,
    teamA: m.team_teamAId,
    teamB: m.team_teamBId,
    winner: m.team_winnerTeamId,
  }));
}

async function loadKnockoutContext(
  tournamentId: string,
): Promise<KnockoutContext | null> {
  const tournament = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.id, tournamentId),
    columns: {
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

  const groups = await db.query.tournamentGroups.findMany({
    where: eq(schema.tournamentGroups.tournamentId, tournamentId),
    orderBy: [
      asc(schema.tournamentGroups.sortOrder),
      asc(schema.tournamentGroups.name),
    ],
    with: {
      groupTeams: {
        with: {
          team: { columns: { id: true, name: true, colorHex: true } },
        },
      },
    },
  });

  const groupMatchesRaw = await db.query.matches.findMany({
    where: and(
      eq(schema.matches.tournamentId, tournamentId),
      isNotNull(schema.matches.groupId),
    ),
    columns: {
      id: true,
      groupId: true,
      status: true,
      resultType: true,
      winnerTeamId: true,
      teamAId: true,
      teamBId: true,
      draftData: true,
    },
    with: {
      team_teamAId: { columns: { name: true } },
      team_teamBId: { columns: { name: true } },
      innings: {
        columns: {
          battingTeamId: true,
          runs: true,
          wickets: true,
          legalBalls: true,
          ballsUnknown: true,
        },
      },
    },
  });

  const groupMatches = groupMatchesRaw.map((m) => ({
    ...m,
    teamA: m.team_teamAId,
    teamB: m.team_teamBId,
  }));

  const groupTables: GroupStandingGroup[] = groups.map((group) => {
    const members = group.groupTeams
      .map((entry) => entry.team)
      .sort((a, b) => a.name.localeCompare(b.name));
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

  const knockoutRows =
    stages.length === 0
      ? []
      : await db.query.matches.findMany({
          where: and(
            eq(schema.matches.tournamentId, tournamentId),
            isNotNull(schema.matches.bracketSlot),
          ),
          orderBy: [asc(schema.matches.bracketSlot)],
          columns: {
            id: true,
            stage: true,
            bracketSlot: true,
            status: true,
            scheduledAt: true,
            venue: true,
            resultType: true,
            winnerTeamId: true,
          },
          with: {
            team_teamAId: { columns: { id: true, name: true, colorHex: true } },
            team_teamBId: { columns: { id: true, name: true, colorHex: true } },
            team_winnerTeamId: { columns: { id: true, name: true } },
          },
        });

  const knockoutMatches: KnockoutMatchRow[] = knockoutRows.map((m) => ({
    id: m.id,
    stage: m.stage as MatchStage,
    bracketSlot: m.bracketSlot,
    status: m.status,
    scheduledAt: m.scheduledAt,
    venue: m.venue,
    resultType: m.resultType,
    winnerTeamId: m.winnerTeamId,
    teamA: m.team_teamAId,
    teamB: m.team_teamBId,
    winner: m.team_winnerTeamId,
  }));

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
  const rows = await db
    .select({ id: schema.matches.id })
    .from(schema.matches)
    .where(
      and(
        eq(schema.matches.tournamentId, tournamentId),
        isNotNull(schema.matches.bracketSlot),
      ),
    );
  return rows.length;
}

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
  const groupRounds = groups.map((group) => ({
    groupId: group.id,
    rounds: roundRobin(group.teams.map((entry) => entry.teamId)),
  }));

  const maxRounds = Math.max(
    0,
    ...groupRounds.map((entry) => entry.rounds.length),
  );

  // Schedule round-by-round and interleave across groups so Round 1 finishes
  // across all groups (e.g. Group A #1, Group B #1, Group A #2, Group B #2)
  // before Round 2 begins.
  for (let roundIndex = 0; roundIndex < maxRounds; roundIndex += 1) {
    const maxPairsInRound = Math.max(
      0,
      ...groupRounds.map((entry) => entry.rounds[roundIndex]?.length ?? 0),
    );
    for (let pairIndex = 0; pairIndex < maxPairsInRound; pairIndex += 1) {
      for (const entry of groupRounds) {
        const pair = entry.rounds[roundIndex]?.[pairIndex];
        if (!pair) continue;
        const [teamAId, teamBId] = pair;
        fixtures.push({
          groupId: entry.groupId,
          round: roundIndex + 1,
          teamAId,
          teamBId,
        });
      }
    }
  }

  return fixtures;
}

groupsRouter.get("/", async (c) => {
  const tournamentId = c.req.query("tournamentId") || undefined;
  if (!tournamentId) {
    return fail(c, 400, "INVALID_INPUT", "Choose a tournament first.");
  }

  const items = await loadGroupsForTournament(tournamentId);
  c.header("Cache-Control", "no-store");
  return c.json({ items });
});

groupsRouter.post("/generate", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = generateGroupsSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);
  const data = input.data;

  const tournament = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.id, data.tournamentId),
    columns: {
      id: true,
      name: true,
      status: true,
      oversPerInnings: true,
      playersPerSide: true,
    },
  });
  if (!tournament) return fail(c, 404, "NOT_FOUND", "Tournament not found.");
  if (["COMPLETED", "CANCELLED"].includes(tournament.status)) {
    return fail(c, 409, "TOURNAMENT_CLOSED", "This tournament is closed.");
  }

  if ((await knockoutMatchCount(tournament.id)) > 0) {
    return fail(
      c,
      409,
      "KNOCKOUT_FIXTURES_EXIST",
      "Knockout fixtures already exist. Delete them before regenerating the groups.",
    );
  }

  const teamRows = await db.query.teams.findMany({
    where: eq(schema.teams.tournamentId, tournament.id),
    orderBy: [asc(schema.teams.createdAt), asc(schema.teams.name)],
    columns: { id: true, name: true },
  });
  const teams = data.shuffle ? shuffled(teamRows) : teamRows;

  const groupCount = data.groupCount;
  if (teams.length < groupCount * 2) {
    return fail(
      c,
      400,
      "NOT_ENOUGH_TEAMS",
      `${groupCount} groups need at least ${groupCount * 2} teams. This tournament has ${teams.length}.`,
    );
  }

  const existingGroupFixtures = await db
    .select({ id: schema.matches.id })
    .from(schema.matches)
    .where(
      and(
        eq(schema.matches.tournamentId, tournament.id),
        isNotNull(schema.matches.groupId),
      ),
    );
  if (existingGroupFixtures.length > 0) {
    return fail(
      c,
      409,
      "GROUP_FIXTURES_EXIST",
      "Group-stage fixtures already exist. Delete those fixtures before regenerating the groups.",
    );
  }

  const scheduledAt = data.startAt ?? new Date();
  const venue = data.venue || null;
  const now = new Date();

  const result = await db.transaction(async (tx) => {
    await tx
      .delete(schema.tournamentGroups)
      .where(eq(schema.tournamentGroups.tournamentId, tournament.id));

    const groups: Array<{ id: string; name: string }> = [];
    const names = resolveGroupNames(groupCount, data.groupNames);
    for (let index = 0; index < groupCount; index += 1) {
      const id = crypto.randomUUID();
      const name = names[index]!;
      await tx.insert(schema.tournamentGroups).values({
        id,
        tournamentId: tournament.id,
        name,
        sortOrder: index,
        createdAt: now,
        updatedAt: now,
      });
      groups.push({ id, name });
    }

    await tx.insert(schema.groupTeams).values(
      teams.map((team, index) => ({
        id: crypto.randomUUID(),
        groupId: groups[index % groupCount]!.id,
        teamId: team.id,
        createdAt: now,
      })),
    );

    let matchCount = 0;
    if (data.createFixtures) {
      const memberships = await tx
        .select({
          groupId: schema.groupTeams.groupId,
          teamId: schema.groupTeams.teamId,
        })
        .from(schema.groupTeams)
        .where(
          inArray(
            schema.groupTeams.groupId,
            groups.map((group) => group.id),
          ),
        )
        .orderBy(asc(schema.groupTeams.createdAt));

      const fixtures = planFixtures(
        groups.map((group) => ({
          id: group.id,
          teams: memberships.filter((entry) => entry.groupId === group.id),
        })),
      );

      for (const [index, fixture] of fixtures.entries()) {
        await tx.insert(schema.matches).values({
          id: crypto.randomUUID(),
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
          createdAt: now,
          updatedAt: now,
        });
      }
      matchCount = fixtures.length;
    }

    return { groups, matchCount };
  });

  await recordAudit(c, "GROUPS_GENERATE", "Tournament", tournament.id, {
    after: {
      groupCount,
      createFixtures: data.createFixtures,
      matchCount: result.matchCount,
    },
  });

  const items = await loadGroupsForTournament(tournament.id);
  return c.json({ items, matchCount: result.matchCount }, 201);
});

groupsRouter.post("/fixtures", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = generateFixturesSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);
  const data = input.data;

  const tournament = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.id, data.tournamentId),
    columns: {
      id: true,
      status: true,
      oversPerInnings: true,
      playersPerSide: true,
    },
  });
  if (!tournament) return fail(c, 404, "NOT_FOUND", "Tournament not found.");
  if (["COMPLETED", "CANCELLED"].includes(tournament.status)) {
    return fail(c, 409, "TOURNAMENT_CLOSED", "This tournament is closed.");
  }

  if ((await knockoutMatchCount(tournament.id)) > 0) {
    return fail(
      c,
      409,
      "KNOCKOUT_FIXTURES_EXIST",
      "Knockout fixtures already exist. Delete them before adding group fixtures.",
    );
  }

  const groups = await db.query.tournamentGroups.findMany({
    where: eq(schema.tournamentGroups.tournamentId, tournament.id),
    orderBy: [
      asc(schema.tournamentGroups.sortOrder),
      asc(schema.tournamentGroups.name),
    ],
    with: {
      groupTeams: { columns: { teamId: true } },
      matches: { columns: { id: true } },
    },
  });
  if (groups.length === 0) {
    return fail(c, 400, "NO_GROUPS", "Create groups before generating fixtures.");
  }
  if (groups.some((group) => group.groupTeams.length < 2)) {
    return fail(
      c,
      400,
      "GROUP_TOO_SMALL",
      "Every group needs at least two teams before fixtures can be generated.",
    );
  }

  const existing = groups.reduce((total, group) => total + group.matches.length, 0);
  if (existing > 0) {
    return fail(
      c,
      409,
      "GROUP_FIXTURES_EXIST",
      "Group-stage fixtures already exist for this tournament.",
    );
  }

  const fixtures = planFixtures(
    groups.map((group) => ({ id: group.id, teams: group.groupTeams })),
  );
  const scheduledAt = data.startAt ?? new Date();
  const venue = data.venue || null;
  const now = new Date();

  await db.transaction(async (tx) => {
    for (const [index, fixture] of fixtures.entries()) {
      await tx.insert(schema.matches).values({
        id: crypto.randomUUID(),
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
        createdAt: now,
        updatedAt: now,
      });
    }
  });

  await recordAudit(c, "GROUP_FIXTURES_GENERATE", "Tournament", tournament.id, {
    after: { matchCount: fixtures.length },
  });

  return c.json({ matchCount: fixtures.length }, 201);
});

groupsRouter.get("/knockout", async (c) => {
  const tournamentId = c.req.query("tournamentId") || undefined;
  if (!tournamentId) {
    return fail(c, 400, "INVALID_INPUT", "Choose a tournament first.");
  }

  const context = await loadKnockoutContext(tournamentId);
  if (!context) return fail(c, 404, "NOT_FOUND", "Tournament not found.");

  c.header("Cache-Control", "no-store");
  return c.json({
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
});

groupsRouter.post("/knockout", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = generateKnockoutSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);
  const data = input.data;

  const context = await loadKnockoutContext(data.tournamentId);
  if (!context) return fail(c, 404, "NOT_FOUND", "Tournament not found.");
  if (["COMPLETED", "CANCELLED"].includes(context.tournament.status)) {
    return fail(c, 409, "TOURNAMENT_CLOSED", "This tournament is closed.");
  }
  if (context.tournament.knockoutTeams === 0) {
    return fail(
      c,
      400,
      "NO_KNOCKOUT_STAGE",
      "This tournament does not have a knockout stage.",
    );
  }
  if (!context.nextStage || !context.canCreate) {
    return fail(
      c,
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
      c,
      409,
      "KNOCKOUT_NOT_READY",
      "Record a winner for every match in the previous round first.",
    );
  }

  const existing = await db
    .select({ id: schema.matches.id })
    .from(schema.matches)
    .where(
      and(
        eq(schema.matches.tournamentId, context.tournament.id),
        eq(schema.matches.stage, nextStage),
        isNotNull(schema.matches.bracketSlot),
      ),
    );
  if (existing.length > 0) {
    return fail(
      c,
      409,
      "KNOCKOUT_ROUND_EXISTS",
      "This knockout round has already been created.",
    );
  }

  const scheduledAt = data.startAt ?? new Date();
  const venue = data.venue || null;
  const now = new Date();

  const createdIds: string[] = [];
  await db.transaction(async (tx) => {
    for (const [index, pair] of pairings.entries()) {
      const id = crypto.randomUUID();
      await tx.insert(schema.matches).values({
        id,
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
        createdAt: now,
        updatedAt: now,
      });
      createdIds.push(id);
    }
  });

  const items = await loadKnockoutMatchesByIds(createdIds);

  await recordAudit(c, "KNOCKOUT_GENERATE", "Tournament", context.tournament.id, {
    after: { stage: nextStage, matchCount: items.length },
  });

  return c.json(
    {
      stage: nextStage,
      matchCount: items.length,
      items,
    },
    201,
  );
});

groupsRouter.patch("/:id", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = renameGroupSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);

  const group = await db.query.tournamentGroups.findFirst({
    where: eq(schema.tournamentGroups.id, c.req.param("id")),
    columns: { id: true, name: true, tournamentId: true },
  });
  if (!group) return fail(c, 404, "NOT_FOUND", "Group not found.");

  const clash = await db.query.tournamentGroups.findFirst({
    where: and(
      eq(schema.tournamentGroups.tournamentId, group.tournamentId),
      ne(schema.tournamentGroups.id, group.id),
      ilike(schema.tournamentGroups.name, input.data.name),
    ),
    columns: { id: true },
  });
  if (clash) {
    return fail(c, 409, "DUPLICATE_GROUP", "Another group already uses that name.");
  }

  await db
    .update(schema.tournamentGroups)
    .set({ name: input.data.name, updatedAt: new Date() })
    .where(eq(schema.tournamentGroups.id, group.id));
  await recordAudit(c, "GROUP_RENAME", "TournamentGroup", group.id, {
    before: { name: group.name },
    after: { name: input.data.name },
  });
  return c.json({ ok: true, group: { id: group.id, name: input.data.name } });
});

groupsRouter.post("/move-team", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = moveTeamSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);
  const { teamId, groupId } = input.data;

  const target = await db.query.tournamentGroups.findFirst({
    where: eq(schema.tournamentGroups.id, groupId),
    with: { matches: { columns: { id: true } } },
  });
  if (!target) return fail(c, 404, "NOT_FOUND", "Group not found.");

  const team = await db.query.teams.findFirst({
    where: eq(schema.teams.id, teamId),
    columns: { id: true, tournamentId: true },
  });
  if (!team || team.tournamentId !== target.tournamentId) {
    return fail(c, 400, "INVALID_TEAM", "That team is not part of this tournament.");
  }

  const current = await db.query.groupTeams.findFirst({
    where: eq(schema.groupTeams.teamId, teamId),
    columns: { id: true, groupId: true },
  });
  if (current?.groupId === groupId) return c.json({ ok: true });

  let sourceHasMatches = false;
  if (current) {
    const sourceMatches = await db
      .select({ id: schema.matches.id })
      .from(schema.matches)
      .where(eq(schema.matches.groupId, current.groupId))
      .limit(1);
    sourceHasMatches = sourceMatches.length > 0;
  }
  if (target.matches.length > 0 || sourceHasMatches) {
    return fail(
      c,
      409,
      "GROUP_HAS_MATCHES",
      "Group fixtures already exist. Delete them before moving teams between groups.",
    );
  }

  if (current) {
    await db
      .update(schema.groupTeams)
      .set({ groupId })
      .where(eq(schema.groupTeams.teamId, teamId));
  } else {
    await db.insert(schema.groupTeams).values({
      id: crypto.randomUUID(),
      groupId,
      teamId,
      createdAt: new Date(),
    });
  }
  await recordAudit(c, "GROUP_MOVE_TEAM", "Team", teamId, {
    before: { groupId: current?.groupId ?? null },
    after: { groupId },
  });
  return c.json({ ok: true });
});

groupsRouter.delete("/:id", async (c) => {
  const group = await db.query.tournamentGroups.findFirst({
    where: eq(schema.tournamentGroups.id, c.req.param("id")),
    with: { matches: { columns: { id: true } } },
  });
  if (!group) return fail(c, 404, "NOT_FOUND", "Group not found.");
  if (group.matches.length > 0) {
    return fail(
      c,
      409,
      "GROUP_HAS_MATCHES",
      "This group has fixtures. Delete the fixtures before removing the group.",
    );
  }

  await db
    .delete(schema.tournamentGroups)
    .where(eq(schema.tournamentGroups.id, group.id));
  await recordAudit(c, "GROUP_DELETE", "TournamentGroup", group.id, {
    before: group,
  });
  return c.json({ ok: true });
});
