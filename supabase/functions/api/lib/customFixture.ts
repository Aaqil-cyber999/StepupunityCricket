import { asc, eq } from "drizzle-orm";
import {
  computeStandings,
  type MatchStage,
  type MatchStatus,
  type ResultType,
  type StandingsConfig,
} from "@stepup/shared";
import { db, schema } from "./db/client.ts";
import { ensureCustomFixtureTables } from "./customFixtureTable.ts";
import { loadMatchNumberMap } from "./matchNumber.ts";
import {
  formatNrr,
  loadSystemSettings,
  toStandingsMatchFact,
} from "./standings.ts";

export type FixtureMode = "KNOCKOUT" | "CUSTOM";

interface TeamMini {
  id: string;
  name: string;
  shortName: string | null;
  colorHex: string;
  logoUrl: string | null;
}

export interface CustomStandingRow {
  position: number;
  teamId: string;
  teamName: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  nrr: string;
  status: "QUALIFIED" | "ELIMINATED" | "ACTIVE";
}

export interface CustomMatchSummary {
  id: string;
  matchId: string;
  matchNumber: string;
  roundNumber: number;
  groupCode: string | null;
  matchCode: string;
  title: string;
  status: MatchStatus;
  stage: MatchStage;
  scheduledAt: string;
  venue: string;
  teamA: TeamMini;
  teamB: TeamMini;
  winnerTeamId: string | null;
  resultText: string | null;
  scoreA: string | null;
  scoreB: string | null;
}

function formatInningsScore(
  innings: Array<{ battingTeamId: string; runs: number; wickets: number; legalBalls: number }>,
  teamId: string,
): string | null {
  const row = innings.find((i) => i.battingTeamId === teamId);
  if (!row) return null;
  const overs = `${Math.floor(row.legalBalls / 6)}.${row.legalBalls % 6}`;
  return `${row.runs}/${row.wickets} (${overs})`;
}

export function customMatchSlotTime(
  startDate: Date | string | null | undefined,
  slotIndex: number,
): Date {
  const iso =
    startDate instanceof Date
      ? startDate.toISOString()
      : typeof startDate === "string" && startDate.trim()
        ? startDate.trim()
        : new Date().toISOString();
  const datePart = iso.slice(0, 10);
  const base = new Date(`${datePart}T08:00:00+05:30`);
  const baseMs = Number.isNaN(base.getTime()) ? Date.now() : base.getTime();
  return new Date(baseMs + slotIndex * 30 * 60_000);
}

export async function createCustomRoundMatch(params: {
  tournamentId: string;
  roundNumber: number;
  groupCode: string | null;
  matchCode: string;
  title: string;
  stage: MatchStage;
  teamAId: string;
  teamBId: string;
  oversPerInnings: number;
  playersPerSide: number;
  venue: string;
  scheduledAt: Date;
}) {
  const now = new Date();
  const matchId = crypto.randomUUID();
  const customId = crypto.randomUUID();

  await db.transaction(async (tx) => {
    await tx.insert(schema.matches).values({
      id: matchId,
      tournamentId: params.tournamentId,
      teamAId: params.teamAId,
      teamBId: params.teamBId,
      stage: params.stage,
      round: params.roundNumber,
      scheduledAt: params.scheduledAt,
      venue: params.venue,
      oversPerInnings: params.oversPerInnings,
      playersPerSide: params.playersPerSide,
      status: "SCHEDULED",
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(schema.customFixtureMatches).values({
      id: customId,
      tournamentId: params.tournamentId,
      matchId,
      roundNumber: params.roundNumber,
      groupCode: params.groupCode,
      matchCode: params.matchCode,
      title: params.title,
      createdAt: now,
    });
  });

  return matchId;
}

export async function loadCustomFixtureState(
  tournamentId: string,
  options: { syncRound3?: boolean } = {},
) {
  await ensureCustomFixtureTables();

  const tournament = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.id, tournamentId),
    columns: {
      id: true,
      name: true,
      slug: true,
      venue: true,
      oversPerInnings: true,
      playersPerSide: true,
      pointsForWin: true,
      pointsForTie: true,
      pointsForNoResult: true,
      startDate: true,
    },
  });
  if (!tournament) return null;

  const [configRow] = await db
    .select()
    .from(schema.customFixtureConfigs)
    .where(eq(schema.customFixtureConfigs.tournamentId, tournamentId))
    .limit(1);

  const fixtureMode: FixtureMode =
    configRow?.fixtureMode === "CUSTOM" ? "CUSTOM" : "KNOCKOUT";
  const round2Unlocked = Boolean(configRow?.round2Unlocked);
  const round3Confirmed = Boolean(configRow?.round3Confirmed);

  const teamRows = await db
    .select({
      id: schema.teams.id,
      name: schema.teams.name,
      shortName: schema.teams.shortName,
      colorHex: schema.teams.colorHex,
      logoUrl: schema.teams.logoUrl,
    })
    .from(schema.teams)
    .where(eq(schema.teams.tournamentId, tournamentId))
    .orderBy(asc(schema.teams.name));

  const teamMap = new Map<string, TeamMini>(teamRows.map((t) => [t.id, t]));

  const groupRows = await db
    .select()
    .from(schema.customFixtureGroups)
    .where(eq(schema.customFixtureGroups.tournamentId, tournamentId))
    .orderBy(asc(schema.customFixtureGroups.roundNumber), asc(schema.customFixtureGroups.groupCode));

  const loadCustomMatchRows = async () => {
    const cfRows = await db
      .select()
      .from(schema.customFixtureMatches)
      .where(eq(schema.customFixtureMatches.tournamentId, tournamentId))
      .orderBy(asc(schema.customFixtureMatches.roundNumber), asc(schema.customFixtureMatches.matchCode));

    if (cfRows.length === 0) return [];

    const matchRows = await db.query.matches.findMany({
      where: eq(schema.matches.tournamentId, tournamentId),
      with: {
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
    const matchById = new Map(matchRows.map((m) => [m.id, m]));
    return cfRows
      .map((cf) => {
        const match = matchById.get(cf.matchId);
        return match ? { cf, match } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  };

  let joinedMatches = await loadCustomMatchRows();

  // Auto-populate Round 3 Match 3 and Match 4 once prerequisite matches complete.
  if (options.syncRound3 !== false && round3Confirmed) {
    const byCode = new Map(joinedMatches.map((item) => [item.cf.matchCode, item]));
    const m1 = byCode.get("R3-M1")?.match;
    const m2 = byCode.get("R3-M2")?.match;
    const m3 = byCode.get("R3-M3")?.match;
    const m4 = byCode.get("R3-M4")?.match;

    let createdAny = false;
    if (
      !m3 &&
      m1?.status === "COMPLETED" &&
      m1.winnerTeamId &&
      m2?.status === "COMPLETED" &&
      m2.winnerTeamId
    ) {
      const m1LoserId = m1.winnerTeamId === m1.teamAId ? m1.teamBId : m1.teamAId;
      const m2WinnerId = m2.winnerTeamId;
      if (m1LoserId !== m2WinnerId) {
        await createCustomRoundMatch({
          tournamentId,
          roundNumber: 3,
          groupCode: null,
          matchCode: "R3-M3",
          title: "Match 3 · Final Qualifier",
          stage: "SEMI",
          teamAId: m1LoserId,
          teamBId: m2WinnerId,
          oversPerInnings: tournament.oversPerInnings,
          playersPerSide: tournament.playersPerSide,
          venue: tournament.venue,
          scheduledAt: customMatchSlotTime(tournament.startDate, 17),
        });
        createdAny = true;
      }
    }

    if (createdAny) {
      joinedMatches = await loadCustomMatchRows();
    }

    const byCodeAfterM3 = new Map(joinedMatches.map((item) => [item.cf.matchCode, item]));
    const m1Latest = byCodeAfterM3.get("R3-M1")?.match;
    const m3Latest = byCodeAfterM3.get("R3-M3")?.match;
    if (
      !m4 &&
      m1Latest?.status === "COMPLETED" &&
      m1Latest.winnerTeamId &&
      m3Latest?.status === "COMPLETED" &&
      m3Latest.winnerTeamId
    ) {
      const m1WinnerId = m1Latest.winnerTeamId;
      const m3WinnerId = m3Latest.winnerTeamId;
      if (m1WinnerId !== m3WinnerId) {
        await createCustomRoundMatch({
          tournamentId,
          roundNumber: 3,
          groupCode: null,
          matchCode: "R3-M4",
          title: "Match 4 · Grand Final",
          stage: "FINAL",
          teamAId: m1WinnerId,
          teamBId: m3WinnerId,
          oversPerInnings: tournament.oversPerInnings,
          playersPerSide: tournament.playersPerSide,
          venue: tournament.venue,
          scheduledAt: customMatchSlotTime(tournament.startDate, 18),
        });
        joinedMatches = await loadCustomMatchRows();
      }
    }
  }

  const matchNumbers = await loadMatchNumberMap([tournamentId]);
  const settings = await loadSystemSettings();
  const standingsCfg: StandingsConfig = {
    pointsForWin: tournament.pointsForWin,
    pointsForTie: tournament.pointsForTie,
    pointsForNoResult: tournament.pointsForNoResult,
    nrrEnabled: settings.nrrEnabled,
    countTiedMatchesAsPlayed: settings.countTiedMatchesAsPlayed,
    oversPerInnings: tournament.oversPerInnings,
    playersPerSide: tournament.playersPerSide,
  };

  const toSummary = (item: (typeof joinedMatches)[number]): CustomMatchSummary => {
    const { cf, match } = item;
    const teamA = teamMap.get(match.teamAId) ?? {
      id: match.teamAId,
      name: "TBD",
      shortName: "TBD",
      colorHex: "#64748b",
      logoUrl: null,
    };
    const teamB = teamMap.get(match.teamBId) ?? {
      id: match.teamBId,
      name: "TBD",
      shortName: "TBD",
      colorHex: "#64748b",
      logoUrl: null,
    };
    return {
      id: cf.id,
      matchId: match.id,
      matchNumber: matchNumbers.get(match.id) ?? "M-001",
      roundNumber: cf.roundNumber,
      groupCode: cf.groupCode,
      matchCode: cf.matchCode,
      title: cf.title,
      status: match.status as MatchStatus,
      stage: match.stage as MatchStage,
      scheduledAt: match.scheduledAt.toISOString(),
      venue: match.venue ?? tournament.venue,
      teamA,
      teamB,
      winnerTeamId: match.winnerTeamId,
      resultText: match.resultNote ?? null,
      scoreA: formatInningsScore(match.innings, match.teamAId),
      scoreB: formatInningsScore(match.innings, match.teamBId),
    };
  };

  const buildRoundGroups = (roundNumber: 1 | 2) => {
    const rGroups = groupRows.filter((g) => g.roundNumber === roundNumber);
    const rMatches = joinedMatches.filter((m) => m.cf.roundNumber === roundNumber);

    return rGroups.map((g) => {
      const slotIds = [g.slot1TeamId, g.slot2TeamId, g.slot3TeamId];
      const slotSet = new Set(slotIds);
      const groupJoined = rMatches.filter(
        (m) =>
          (slotSet.has(m.match.teamAId) && slotSet.has(m.match.teamBId)) ||
          (m.cf.groupCode === g.groupCode &&
            !rGroups.some(
              (other) =>
                other.groupCode !== g.groupCode &&
                [other.slot1TeamId, other.slot2TeamId, other.slot3TeamId].includes(
                  m.match.teamAId,
                ) &&
                [other.slot1TeamId, other.slot2TeamId, other.slot3TeamId].includes(
                  m.match.teamBId,
                ),
            )),
      );
      const groupCompleted =
        groupJoined.length === 3 &&
        groupJoined.every((m) => m.match.status === "COMPLETED");

      const names = Object.fromEntries(
        slotIds.map((id) => [id, teamMap.get(id)?.name ?? "Unknown"]),
      );
      const facts = groupJoined.map((m) =>
        toStandingsMatchFact({
          id: m.match.id,
          status: m.match.status as MatchStatus,
          resultType: m.match.resultType as ResultType | null,
          winnerTeamId: m.match.winnerTeamId,
          teamAId: m.match.teamAId,
          teamBId: m.match.teamBId,
          teamA: teamMap.get(m.match.teamAId) ?? null,
          teamB: teamMap.get(m.match.teamBId) ?? null,
          innings: m.match.innings,
          draftData: m.match.draftData,
        }),
      );

      const rawStandings = computeStandings(facts, slotIds, standingsCfg, names);
      const anyPlayed = rawStandings.some((row) => row.played > 0);
      const orderedStandings = anyPlayed
        ? rawStandings
        : [...rawStandings].sort(
          (a, b) => slotIds.indexOf(a.teamId) - slotIds.indexOf(b.teamId),
        );
      const standings: CustomStandingRow[] = orderedStandings.map((row, idx) => ({
        position: idx + 1,
        teamId: row.teamId,
        teamName: teamMap.get(row.teamId)?.name ?? row.teamName ?? "Unknown",
        played: row.played,
        won: row.won,
        lost: row.lost,
        tied: row.tied,
        noResult: row.noResult,
        points: row.points,
        nrr: formatNrr(row.nrr),
        status: groupCompleted
          ? idx === 2
            ? "ELIMINATED"
            : "QUALIFIED"
          : "ACTIVE",
      }));

      return {
        groupCode: g.groupCode,
        slots: slotIds.map((id) => teamMap.get(id) ?? null),
        completed: groupCompleted,
        matches: groupJoined.map(toSummary),
        standings,
      };
    });
  };

  const round1Groups = buildRoundGroups(1);
  const round2Groups = buildRoundGroups(2);

  const round1Matches = joinedMatches
    .filter((m) => m.cf.roundNumber === 1)
    .map(toSummary)
    .sort((a, b) => a.matchNumber.localeCompare(b.matchNumber));
  const round2Matches = joinedMatches
    .filter((m) => m.cf.roundNumber === 2)
    .map(toSummary)
    .sort((a, b) => a.matchNumber.localeCompare(b.matchNumber));
  const round3Matches = joinedMatches
    .filter((m) => m.cf.roundNumber === 3)
    .map(toSummary)
    .sort((a, b) => a.matchNumber.localeCompare(b.matchNumber));
  const r3ByCode = new Map(round3Matches.map((m) => [m.matchCode, m]));

  const r1Completed =
    round1Matches.length === 9 && round1Matches.every((m) => m.status === "COMPLETED");
  const r2Completed =
    round2Matches.length === 6 && round2Matches.every((m) => m.status === "COMPLETED");

  const finalMatch = r3ByCode.get("R3-M4") ?? null;
  const champion =
    finalMatch?.status === "COMPLETED" && finalMatch.winnerTeamId
      ? teamMap.get(finalMatch.winnerTeamId) ?? null
      : null;
  const runnerUp =
    finalMatch?.status === "COMPLETED" && finalMatch.winnerTeamId
      ? finalMatch.winnerTeamId === finalMatch.teamA.id
        ? finalMatch.teamB
        : finalMatch.teamA
      : null;

  return {
    tournamentId,
    fixtureMode,
    round2Unlocked,
    round3Confirmed,
    teams: teamRows,
    round1: {
      groups: round1Groups,
      matches: round1Matches,
      completed: r1Completed,
      hasStartedMatches: round1Matches.some((m) => m.status !== "SCHEDULED"),
    },
    round2: {
      unlocked: round2Unlocked,
      groups: round2Groups,
      matches: round2Matches,
      completed: r2Completed,
      hasStartedMatches: round2Matches.some((m) => m.status !== "SCHEDULED"),
    },
    round3: {
      confirmed: round3Confirmed,
      readyToConfirm: round2Groups.length === 2 && r2Completed,
      match1: r3ByCode.get("R3-M1") ?? null,
      match2: r3ByCode.get("R3-M2") ?? null,
      match3: r3ByCode.get("R3-M3") ?? null,
      match4: finalMatch,
      champion,
      runnerUp,
    },
  };
}
