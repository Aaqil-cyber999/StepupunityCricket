import { asc, eq } from "drizzle-orm";
import {
  DEFAULT_SETTINGS,
  computeStandings,
  systemSettingsSchema,
} from "@stepup/shared";
import type {
  MatchStatus,
  ResultType,
  StandingRow,
  StandingsConfig,
  StandingsInningsFact,
  StandingsMatchFact,
} from "@stepup/shared";
import { db, schema } from "./db/client.ts";

export async function loadSystemSettings() {
  const rows = await db.select().from(schema.systemSettings);
  const stored: Record<string, unknown> = {};
  for (const row of rows) stored[row.key] = row.value;
  const parsed = systemSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, ...stored });
  return parsed.success ? parsed.data : DEFAULT_SETTINGS;
}

export function parseOversToBalls(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) raw = String(raw);
  if (typeof raw !== "string") return 0;
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const [oversStr, ballsStr] = trimmed.split(".");
  const overs = Number.parseInt(oversStr ?? "0", 10);
  const balls = Number.parseInt(ballsStr ?? "0", 10);
  if (!Number.isFinite(overs) || !Number.isFinite(balls)) return 0;
  return Math.max(0, overs * 6 + (Number.isFinite(balls) ? balls : 0));
}

interface InningsRowLike {
  battingTeamId: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  ballsUnknown?: boolean;
}

export interface StandingsMatchLike {
  id: string;
  status: MatchStatus;
  resultType: ResultType | null;
  winnerTeamId: string | null;
  teamAId: string;
  teamBId: string;
  teamA?: { name: string } | null;
  teamB?: { name: string } | null;
  innings: InningsRowLike[];
  draftData?: unknown;
}

function normalizeTeamName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function toNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
}

function draftInningsFacts(match: StandingsMatchLike): StandingsInningsFact[] | null {
  const raw = (match.draftData as { innings?: unknown } | null | undefined)?.innings;
  if (!Array.isArray(raw) || raw.length === 0) return null;

  const teamAName = match.teamA?.name ? normalizeTeamName(match.teamA.name) : null;
  const teamBName = match.teamB?.name ? normalizeTeamName(match.teamB.name) : null;

  return raw.map((entry, index) => {
    const row = (entry ?? {}) as Record<string, unknown>;
    const totals = (row.totalsOnly ?? {}) as Record<string, unknown>;
    const name = typeof row.team === "string" ? normalizeTeamName(row.team) : "";
    const battingTeamId =
      name && name === teamAName
        ? match.teamAId
        : name && name === teamBName
          ? match.teamBId
          : index === 0
            ? match.teamAId
            : match.teamBId;

    const legalBalls =
      row.overs !== undefined || totals.overs !== undefined
        ? parseOversToBalls(row.overs ?? totals.overs)
        : Math.max(0, toNumber(totals.legalBalls));

    return {
      battingTeamId,
      runs: Math.max(0, toNumber(row.runs ?? totals.runs)),
      wickets: Math.max(0, toNumber(row.wickets ?? totals.wickets)),
      legalBalls,
      ballsUnknown: false,
    };
  });
}

export function toStandingsMatchFact(match: StandingsMatchLike): StandingsMatchFact {
  const innings: StandingsInningsFact[] =
    match.innings.length > 0
      ? match.innings.map((inning) => ({
          battingTeamId: inning.battingTeamId,
          runs: inning.runs,
          wickets: inning.wickets,
          legalBalls: inning.legalBalls,
          ballsUnknown: inning.ballsUnknown ?? false,
        }))
      : draftInningsFacts(match) ?? [];

  return {
    matchId: match.id,
    status: match.status,
    resultType: match.resultType,
    winnerTeamId: match.winnerTeamId,
    teamAId: match.teamAId,
    teamBId: match.teamBId,
    innings,
  };
}

export interface TournamentStandingsRow {
  position: number;
  groupName: string;
  row: StandingRow;
}

export async function computeTournamentTeamStandings(
  tournamentId: string,
): Promise<Map<string, TournamentStandingsRow>> {
  const standings = new Map<string, TournamentStandingsRow>();

  const tournament = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.id, tournamentId),
    columns: {
      id: true,
      oversPerInnings: true,
      playersPerSide: true,
      pointsForWin: true,
      pointsForTie: true,
      pointsForNoResult: true,
    },
  });
  if (!tournament) return standings;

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
    orderBy: [asc(schema.tournamentGroups.sortOrder), asc(schema.tournamentGroups.name)],
    with: {
      groupTeams: {
        with: {
          team: {
            columns: { id: true, name: true },
          },
        },
      },
    },
  });

  const matchRows = await db.query.matches.findMany({
    where: eq(schema.matches.tournamentId, tournamentId),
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

  const mappedMatches = matchRows.map((m) => ({
    ...m,
    teamA: m.team_teamAId,
    teamB: m.team_teamBId,
  }));

  const groupedTeamIds = new Set<string>();
  for (const group of groups) {
    const members = group.groupTeams
      .map((entry) => entry.team)
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const member of members) groupedTeamIds.add(member.id);

    const names = Object.fromEntries(members.map((team) => [team.id, team.name]));
    const facts = mappedMatches
      .filter((match) => match.groupId === group.id)
      .map((match) => toStandingsMatchFact(match));

    const rows = computeStandings(
      facts,
      members.map((team) => team.id),
      cfg,
      names,
    );

    rows.forEach((row, index) => {
      standings.set(row.teamId, { position: index + 1, groupName: group.name, row });
    });
  }

  const allTeams = await db.query.teams.findMany({
    where: eq(schema.teams.tournamentId, tournamentId),
    columns: { id: true, name: true },
    orderBy: [asc(schema.teams.name)],
  });
  const ungroupedTeams = allTeams.filter((team) => !groupedTeamIds.has(team.id));

  if (ungroupedTeams.length > 0) {
    const ungroupedIds = new Set(ungroupedTeams.map((team) => team.id));
    const names = Object.fromEntries(
      ungroupedTeams.map((team) => [team.id, team.name]),
    );
    const facts = mappedMatches
      .filter(
        (match) =>
          !match.groupId &&
          ungroupedIds.has(match.teamAId) &&
          ungroupedIds.has(match.teamBId),
      )
      .map((match) => toStandingsMatchFact(match));

    const rows = computeStandings(
      facts,
      ungroupedTeams.map((team) => team.id),
      cfg,
      names,
    );

    rows.forEach((row, index) => {
      standings.set(row.teamId, { position: index + 1, groupName: "League", row });
    });
  }

  return standings;
}

export function formatNrr(nrr: number | null): string {
  if (nrr === null || Number.isNaN(nrr)) return "—";
  return `${nrr >= 0 ? "+" : ""}${nrr.toFixed(2)}`;
}
