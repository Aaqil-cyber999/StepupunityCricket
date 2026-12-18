import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { loadMatchNumberMap } from "../lib/matchNumber.js";
import { computeTournamentTeamStandings, formatNrr, loadSystemSettings, parseOversToBalls } from "../lib/standings.js";

export const publicRouter = Router();

// Public scorecards, stats and standings are derived from live match data.
// Never let a browser or proxy serve a cached copy while a match is in progress.
publicRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "player";
}

function teamSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "team";
}

function formatDate(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function playerIdFromDb(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

function matchTeamSlug(teamName: string, slug: string): boolean {
  const normalized = teamSlug(teamName);
  const noHyphen = teamName.toLowerCase().trim().replace(/\s+/g, " ");
  return (
    slug === teamName ||
    slug === normalized ||
    slug === noHyphen.replace(/\s+/g, "-") ||
    slug === noHyphen
  );
}

function normalizeMatchScorecard(match: {
  draftData?: unknown;
  oversPerInnings?: number | null;
  innings?: Array<{
    team?: string | null;
    runs?: number | null;
    wickets?: number | null;
    overs?: string | null;
  }>;
  teamA?: { name?: string | null };
  teamB?: { name?: string | null };
}) {
  const rawInnings = Array.isArray((match as any)?.draftData?.innings)
    ? (match as any).draftData.innings
    : Array.isArray(match.innings)
      ? match.innings
      : [];

  const innings = rawInnings.map((entry: {
    team?: string | null;
    runs?: number | null;
    wickets?: number | null;
    overs?: string | null;
  }) => ({
    team: entry?.team ?? "",
    runs: Number(entry?.runs ?? 0),
    wickets: Number(entry?.wickets ?? 0),
    overs: typeof entry?.overs === "string" ? entry.overs : "0.0",
  }));

  const first = innings[0] ?? null;
  const second = innings[1] ?? null;

  const teamAName = match.teamA?.name ?? "Team A";
  const teamBName = match.teamB?.name ?? "Team B";

  const scoreA = first && (first.team === teamAName || first.team === "") ? `${first.runs}/${first.wickets}` : second && (second.team === teamAName || second.team === "") ? `${second.runs}/${second.wickets}` : null;
  const scoreB = first && (first.team === teamBName || first.team === "") ? `${first.runs}/${first.wickets}` : second && (second.team === teamBName || second.team === "") ? `${second.runs}/${second.wickets}` : null;
  const oversA = first && (first.team === teamAName || first.team === "") ? first.overs : second && (second.team === teamAName || second.team === "") ? second.overs : "0.0";
  const oversB = first && (first.team === teamBName || first.team === "") ? first.overs : second && (second.team === teamBName || second.team === "") ? second.overs : "0.0";

  // Live chase maths for the home page: the side batting second needs the
  // first-innings total plus one, and the remaining balls come from the
  // tournament's overs-per-innings setting.
  const chase = (() => {
    if (!first || !second || !second.team) return null;
    const target = first.runs + 1;
    const totalBalls = Math.max(Number(match.oversPerInnings ?? 20) || 20, 1) * 6;
    const ballsBowled = parseOversToBalls(second.overs);
    if (second.runs >= target || ballsBowled >= totalBalls) return null;
    return {
      battingTeam: second.team,
      target,
      runsNeeded: target - second.runs,
      ballsLeft: totalBalls - ballsBowled,
    };
  })();

  return {
    scoreA,
    scoreB,
    oversA,
    oversB,
    chase,
  };
}

function playerName(player: {
  firstName?: string | null;
  lastName?: string | null;
  displayName?: string | null;
} | null | undefined): string {
  if (!player) return "Unknown";
  return (
    player.displayName?.trim() ||
    [player.firstName, player.lastName].filter(Boolean).join(" ").trim() ||
    "Unknown"
  );
}

function dismissalText(entry: {
  dismissalType: string;
  bowler?: { firstName?: string | null; lastName?: string | null; displayName?: string | null } | null;
  fielder?: { firstName?: string | null; lastName?: string | null; displayName?: string | null } | null;
}): string {
  const bowler = playerName(entry.bowler);
  const fielder = playerName(entry.fielder);
  switch (entry.dismissalType) {
    case "NOT_OUT":
      return "not out";
    case "CAUGHT":
      return `${fielder !== "Unknown" ? `c ${fielder} ` : "c "}b ${bowler}`;
    case "BOWLED":
      return `b ${bowler}`;
    case "LBW":
      return `lbw b ${bowler}`;
    case "STUMPED":
      return `${fielder !== "Unknown" ? `st ${fielder} ` : "st "}b ${bowler}`;
    case "RUN_OUT":
      return fielder !== "Unknown" ? `run out (${fielder})` : "run out";
    case "HIT_WICKET":
      return `hit wicket b ${bowler}`;
    case "RETIRED_HURT":
      return "retired hurt";
    case "RETIRED_OUT":
      return "retired out";
    case "DID_NOT_BAT":
      return "did not bat";
    default:
      return entry.dismissalType.toLowerCase().replace(/_/g, " ");
  }
}

type PlayerHistoryRow = {
  matchId: string;
  scheduledAt: Date | string | null;
  opponent: string;
  tournamentId: string;
  tournamentName: string;
  tournamentSlug: string;
  season: string;
  teamName: string;
  status: string;
  result: string;
  batting: string;
  bowling: string;
  runs: number;
  wickets: number;
};

interface PlayerHistory {
  thirties: number;
  recent: Array<{
    date: string;
    opponent: string;
    batting: string;
    bowling: string;
    result: string;
  }>;
  tournamentHistory: Array<{
    tournamentSlug: string;
    tournamentName: string;
    team: string;
    matches: number;
    runs: number;
    wickets: number;
    season: string;
  }>;
}

function oversLabel(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

/**
 * Career match log for one player. Everything is read back from the persisted
 * fact tables, so it moves automatically when an admin finalises a scorecard.
 */
async function loadPlayerHistory(playerId: string): Promise<PlayerHistory> {
  const selections = await prisma.matchPlayer.findMany({
    where: { playerId, match: { status: { in: ["COMPLETED", "NO_RESULT", "LIVE"] } } },
    include: {
      team: { select: { name: true } },
      match: {
        select: {
          id: true,
          status: true,
          scheduledAt: true,
          resultNote: true,
          winner: { select: { name: true } },
          tournament: {
            select: { id: true, name: true, slug: true, startDate: true },
          },
          teamA: { select: { id: true, name: true } },
          teamB: { select: { id: true, name: true } },
          battingEntries: {
            where: { playerId },
            select: { runs: true, balls: true, dismissalType: true },
          },
          bowlingEntries: {
            where: { playerId },
            select: { legalBalls: true, maidens: true, runsConceded: true, wickets: true },
          },
        },
      },
    },
    orderBy: { match: { scheduledAt: "desc" } },
  });

  const rows: PlayerHistoryRow[] = selections.map((selection) => {
    const match = selection.match;
    const opponent =
      selection.team?.name === match.teamA.name ? match.teamB.name : match.teamA.name;
    const batting = match.battingEntries.find(
      (entry) => entry.dismissalType !== "DID_NOT_BAT",
    );
    const bowling = match.bowlingEntries[0];
    const battingText = batting
      ? `${batting.runs}${["NOT_OUT", "RETIRED_HURT"].includes(batting.dismissalType) ? "*" : ""} (${batting.balls})`
      : "—";
    const bowlingText = bowling
      ? `${bowling.wickets}/${bowling.runsConceded} (${oversLabel(bowling.legalBalls)})`
      : "—";
    const result =
      match.resultNote ??
      (match.winner ? `${match.winner.name} won` : match.status.replace(/_/g, " "));

    return {
      matchId: match.id,
      scheduledAt: match.scheduledAt,
      opponent,
      tournamentId: match.tournament.id,
      tournamentName: match.tournament.name,
      tournamentSlug: match.tournament.slug,
      season: String(new Date(match.tournament.startDate).getFullYear()),
      teamName: selection.team?.name ?? "Free Agent",
      status: match.status,
      result,
      batting: battingText,
      bowling: bowlingText,
      runs: batting?.runs ?? 0,
      wickets: bowling?.wickets ?? 0,
    };
  });

  const byTournament = new Map<string, PlayerHistory["tournamentHistory"][number]>();
  for (const row of rows) {
    const existing = byTournament.get(row.tournamentId);
    if (existing) {
      existing.matches += 1;
      existing.runs += row.runs;
      existing.wickets += row.wickets;
    } else {
      byTournament.set(row.tournamentId, {
        tournamentSlug: row.tournamentSlug,
        tournamentName: row.tournamentName,
        team: row.teamName,
        matches: 1,
        runs: row.runs,
        wickets: row.wickets,
        season: row.season,
      });
    }
  }

  const thirties = selections.reduce((count, selection) => {
    if (selection.match.status !== "COMPLETED") return count;
    const runs = selection.match.battingEntries.reduce(
      (sum, entry) => sum + Number(entry.runs ?? 0),
      0,
    );
    return runs >= 30 && runs < 50 ? count + 1 : count;
  }, 0);

  return {
    thirties,
    recent: rows.slice(0, 10).map((row) => ({
      date: row.scheduledAt
        ? new Date(row.scheduledAt).toISOString().slice(0, 10)
        : "TBC",
      opponent: row.opponent,
      batting: row.batting,
      bowling: row.bowling,
      result: row.result,
    })),
    tournamentHistory: [...byTournament.values()],
  };
}

function toPublicPlayer(
  player: {
    id: string;
    firstName: string;
    lastName: string;
    displayName: string | null;
    playingRole: string;
    battingStyle: string;
    bowlingStyle: string;
    dateOfBirth: Date | string | null;
    bio: string | null;
    photoUrl: string | null;
    isActive: boolean;
    memberships: Array<{
      team: {
        id: string;
        name: string;
        shortName: string | null;
        colorHex: string;
        tournament: { id: string; name: string } | null;
      };
    }>;
    statCache: {
      matchesPlayed: number | null;
      runs: number | null;
      wickets: number | null;
      catches: number | null;
      battingInnings: number | null;
      ballsFaced: number | null;
      fours: number | null;
      sixes: number | null;
      highScore: number | null;
      highScoreNotOut: boolean | null;
      fifties: number | null;
      hundreds: number | null;
      bowlingInnings: number | null;
      bowlingBalls: number | null;
      maidens: number | null;
      runsConceded: number | null;
      bestWickets: number | null;
      bestRunsConceded: number | null;
      stumpings: number | null;
      runOutsDirect: number | null;
      runOutsAssisted: number | null;
      playerOfMatchCount: number | null;
    } | null;
  },
  history?: PlayerHistory,
) {
  const name = playerName(player);
  const activeTeam = player.memberships.find((m) => m.team)?.team ?? null;
  const cache = player.statCache ?? {
    matchesPlayed: 0,
    runs: 0,
    wickets: 0,
    catches: 0,
    battingInnings: 0,
    ballsFaced: 0,
    fours: 0,
    sixes: 0,
    highScore: 0,
    highScoreNotOut: false,
    fifties: 0,
    hundreds: 0,
    bowlingInnings: 0,
    bowlingBalls: 0,
    maidens: 0,
    runsConceded: 0,
    bestWickets: 0,
    bestRunsConceded: 0,
    stumpings: 0,
    runOutsDirect: 0,
    runOutsAssisted: 0,
    playerOfMatchCount: 0,
  };

  const runs = Number(cache.runs ?? 0);
  const innings = Number(cache.battingInnings ?? 0);
  const ballsFaced = Number(cache.ballsFaced ?? 0);
  const wickets = Number(cache.wickets ?? 0);
  const bowlingBalls = Number(cache.bowlingBalls ?? 0);
  const runsConceded = Number(cache.runsConceded ?? 0);

  const average = innings > 0 ? runs / innings : null;
  const strikeRate = ballsFaced > 0 ? (runs / ballsFaced) * 100 : null;
  const bowlingAverage = wickets > 0 ? runsConceded / wickets : null;
  const economy = bowlingBalls > 0 ? (runsConceded / bowlingBalls) * 6 : null;
  const bowlingStrikeRate = wickets > 0 ? bowlingBalls / wickets : null;
  const bestWickets = Number(cache.bestWickets ?? 0);
  const tournamentsCount = new Set(
    player.memberships
      .map((membership) => membership.team?.tournament?.id)
      .filter(Boolean),
  ).size;

  return {
    id: player.id,
    playerId: playerIdFromDb(player.id),
    slug: `${slugify(name)}-${player.id.slice(0, 6)}`,
    name,
    displayName: player.displayName ?? null,
    team: activeTeam?.name ?? "Free Agent",
    teamShort: activeTeam?.shortName ?? "FA",
    teamColor: activeTeam?.colorHex ?? "#64748b",
    role: player.playingRole,
    battingStyle: player.battingStyle,
    bowlingStyle: player.bowlingStyle,
    age: player.dateOfBirth
      ? Math.max(
          16,
          Math.floor(
            (Date.now() - new Date(player.dateOfBirth).getTime()) /
              (365.25 * 24 * 60 * 60 * 1000),
          ),
        )
      : 24,
    bio: player.bio ?? `${name} is a registered player on the Step Up Unity Sports platform.`,
    photoUrl: player.photoUrl ?? undefined,
    isActive: player.isActive,
    stats: {
      tournamentsCount: tournamentsCount || (history?.tournamentHistory.length ?? 0),
      matches: Number(cache.matchesPlayed ?? 0),
      innings,
      runs,
      highScore: `${Number(cache.highScore ?? 0)}${cache.highScoreNotOut ? "*" : ""}`,
      average,
      strikeRate,
      thirties: history?.thirties ?? 0,
      fifties: Number(cache.fifties ?? 0) + Number(cache.hundreds ?? 0),
      hundreds: Number(cache.hundreds ?? 0),
      fours: Number(cache.fours ?? 0),
      sixes: Number(cache.sixes ?? 0),
      bowlingInnings: Number(cache.bowlingInnings ?? 0),
      overs: bowlingBalls > 0 ? (bowlingBalls / 6).toFixed(1) : "0.0",
      runsConceded,
      wickets,
      bestFigures: bestWickets > 0 ? `${bestWickets}/${Number(cache.bestRunsConceded ?? 0)}` : "-",
      bowlingAverage,
      economy,
      bowlingStrikeRate,
      catches: Number(cache.catches ?? 0),
      stumpings: Number(cache.stumpings ?? 0),
      runOuts: Number((cache.runOutsDirect ?? 0) + (cache.runOutsAssisted ?? 0)),
      playerOfMatch: Number(cache.playerOfMatchCount ?? 0),
    },
    recent: history?.recent ?? [],
    tournamentHistory: history?.tournamentHistory ?? [],
  };
}


type TeamStandingsTable = Map<string, Awaited<ReturnType<typeof computeTournamentTeamStandings>>>;

/** Standings for every tournament involved, so team cards show live records. */
async function loadTeamStandings(
  tournamentIds: Array<string | null | undefined>,
): Promise<TeamStandingsTable> {
  const unique = [...new Set(tournamentIds.filter((id): id is string => Boolean(id)))];
  const entries = await Promise.all(
    unique.map(
      async (id) => [id, await computeTournamentTeamStandings(id)] as const,
    ),
  );
  return new Map(entries);
}

function teamStatsFromStandings(
  table: TeamStandingsTable,
  tournamentId: string | null | undefined,
  teamId: string,
) {
  const entry = tournamentId ? table.get(tournamentId)?.get(teamId) : undefined;
  const row = entry?.row;
  return {
    position: entry?.position ?? 0,
    played: row?.played ?? 0,
    won: row?.won ?? 0,
    lost: row?.lost ?? 0,
    tied: row?.tied ?? 0,
    noResult: row?.noResult ?? 0,
    points: row?.points ?? 0,
    nrr: formatNrr(row?.nrr ?? null),
    titles: 0,
  };
}

publicRouter.get("/teams", async (_req, res, next) => {
  try {
    const items = await prisma.team.findMany({
      orderBy: [{ name: "asc" }],
      include: {
        tournament: true,
        captain: true,
        memberships: {
          where: { leftAt: null },
          include: { player: true },
        },
      },
    });

    const standings = await loadTeamStandings(items.map((team) => team.tournamentId));

    const mapped = items.map((team) => ({
      id: team.id,
      slug: teamSlug(team.name),
      name: team.name,
      short: team.shortName ?? team.name.slice(0, 3).toUpperCase(),
      color: team.colorHex,
      logoUrl: team.logoUrl ?? undefined,
      founded: 2024,
      homeGround: team.tournament?.venue ?? "Main Stadium",
      captain: team.captain ? playerName(team.captain) : "TBC",
      about: `${team.name} is a registered team for ${team.tournament?.name ?? "the current season"}.`,
      tournaments: 1,
      squadSize: team.memberships.length,
      stats: teamStatsFromStandings(standings, team.tournamentId, team.id),
      honors: [],
      tournamentId: team.tournamentId,
      tournamentSlug: team.tournament?.slug ?? null,
      tournamentName: team.tournament?.name ?? null,
    }));

    return res.json({ items: mapped, total: mapped.length });
  } catch (error) {
    next(error);
  }
});

publicRouter.get("/teams/:slug", async (req, res, next) => {
  try {
    const slug = req.params.slug;
    const items = await prisma.team.findMany({
      include: {
        tournament: true,
        captain: true,
        memberships: {
          where: { leftAt: null },
          include: { player: { include: { statCache: true } } },
        },
      },
    });

    const item = items.find((team) => {
      const name = team.name ?? "";
      const generatedSlug = teamSlug(name);
      return (
        team.id === slug ||
        generatedSlug === slug ||
        matchTeamSlug(name, slug)
      );
    });

    if (!item) {
      return res.status(404).json({ error: "NOT_FOUND", message: "Team not found." });
    }

    const standings = await loadTeamStandings([item.tournamentId]);

    const teamMatches = await prisma.match.findMany({
      where: { OR: [{ teamAId: item.id }, { teamBId: item.id }] },
      orderBy: [{ scheduledAt: "desc" }],
      take: 25,
      include: {
        tournament: { select: { name: true } },
        teamA: { select: { name: true } },
        teamB: { select: { name: true } },
        winner: { select: { name: true } },
      },
    });

    return res.json({
      id: item.id,
      slug: teamSlug(item.name),
      name: item.name,
      short: item.shortName ?? item.name.slice(0, 3).toUpperCase(),
      color: item.colorHex,
      logoUrl: item.logoUrl ?? undefined,
      founded: 2024,
      homeGround: item.tournament?.venue ?? "Main Stadium",
      captain: item.captain ? playerName(item.captain) : "TBC",
      about: `${item.name} is a registered team for ${item.tournament?.name ?? "the current season"}.`,
      tournaments: 1,
      squadSize: item.memberships.length,
      stats: teamStatsFromStandings(standings, item.tournamentId, item.id),
      honors: [],
      tournamentId: item.tournamentId,
      tournamentSlug: item.tournament?.slug ?? null,
      tournamentName: item.tournament?.name ?? null,
      squad: item.memberships.map((membership) => ({
        id: membership.player.id,
        name: playerName(membership.player),
        role: membership.player.playingRole,
        photoUrl: membership.player.photoUrl ?? undefined,
        stats: {
          runs: Number(membership.player.statCache?.runs ?? 0),
          wickets: Number(membership.player.statCache?.wickets ?? 0),
        },
      })),
      matches: teamMatches.map((match) => ({
        id: match.id,
        date: match.scheduledAt.toISOString().slice(0, 10),
        tournament: match.tournament.name,
        teamA: match.teamA.name,
        teamB: match.teamB.name,
        status: match.status,
        result: match.resultNote ?? match.winner?.name ?? null,
        venue: match.venue ?? item.tournament?.venue ?? "Venue TBC",
      })),
    });
  } catch (error) {
    next(error);
  }
});

publicRouter.get("/players", async (_req, res, next) => {
  try {
    const players = await prisma.player.findMany({
      where: { mergedIntoId: null, isActive: true },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      include: {
        memberships: {
          where: { leftAt: null },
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
        statCache: true,
      },
    });

    return res.json({
      items: players.map((player) => toPublicPlayer(player as any)),
      total: players.length,
    });
  } catch (error) {
    next(error);
  }
});

publicRouter.get("/players/:slug", async (req, res, next) => {
  try {
    const slug = req.params.slug;
    const players = await prisma.player.findMany({
      where: { mergedIntoId: null, isActive: true },
      include: {
        memberships: {
          where: { leftAt: null },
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
        statCache: true,
      },
    });

    const match = players.find((player) => {
      const display = playerName(player);
      const legal = [player.firstName, player.lastName].filter(Boolean).join(" ").trim();
      return [display, legal].some(
        (name) =>
          slug === `${slugify(name)}-${player.id.slice(0, 6)}` ||
          slug === `${slugify(name)}`,
      ) ||
        slug === player.id;
    });

    if (!match) {
      return res.status(404).json({ error: "NOT_FOUND", message: "Player not found." });
    }

    const history = await loadPlayerHistory(match.id);
    return res.json(toPublicPlayer(match as any, history));
  } catch (error) {
    next(error);
  }
});

publicRouter.get("/matches", async (_req, res, next) => {
  try {
    const matches = await prisma.match.findMany({
      orderBy: [{ status: "asc" }],
      take: 50,
      include: {
        tournament: { select: { id: true, name: true, slug: true } },
        teamA: { select: { id: true, name: true, shortName: true } },
        teamB: { select: { id: true, name: true, shortName: true } },
        winner: { select: { id: true, name: true, shortName: true } },
        playerOfMatch: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    const ordered = [...matches].sort((a, b) => {      const statusRank = {
        LIVE: 0,
        SCHEDULED: 1,
        NO_RESULT: 2,
        ABANDONED: 3,
        CANCELLED: 4,
        COMPLETED: 5,
      } as const;

      const aRank = statusRank[a.status as keyof typeof statusRank] ?? 99;
      const bRank = statusRank[b.status as keyof typeof statusRank] ?? 99;

      if (aRank !== bRank) return aRank - bRank;

      const aDate = a.scheduledAt ? new Date(a.scheduledAt).getTime() : 0;
      const bDate = b.scheduledAt ? new Date(b.scheduledAt).getTime() : 0;

      if (a.status === "COMPLETED" && b.status === "COMPLETED") {
        return bDate - aDate;
      }

      return bDate - aDate;
    });

    const [settings, matchNumbers] = await Promise.all([
      loadSystemSettings(),
      loadMatchNumberMap(ordered.map((m) => m.tournament.id)),
    ]);

    return res.json({
      items: ordered.map((match) => {
        const score = normalizeMatchScorecard(match as any);
        const isLiveScorecard =
          match.status !== "COMPLETED" &&
          match.status !== "CANCELLED" &&
          match.status !== "ABANDONED" &&
          match.status !== "NO_RESULT" &&
          !!(match as any)?.draftData &&
          Array.isArray((match as any)?.draftData?.innings) &&
          (match as any).draftData.innings.length > 0;

        // The "show live scores publicly" setting hides draft scores until the
        // match is finalised. The fixture itself stays visible.
        const hideDraftScores =
          !settings.showLiveScoresPublicly && isLiveScorecard;

        return {
          id: match.id,
          matchNumber: matchNumbers.get(match.id) ?? "M-001",
          tournament: match.tournament.name,
          tournamentSlug: match.tournament.slug,
          teamA: {
            name: match.teamA.name,
            short: match.teamA.shortName ?? match.teamA.name.slice(0, 3).toUpperCase(),
            score: hideDraftScores ? undefined : score.scoreA ?? undefined,
            overs: hideDraftScores ? undefined : score.oversA ?? undefined,
          },
          teamB: {
            name: match.teamB.name,
            short: match.teamB.shortName ?? match.teamB.name.slice(0, 3).toUpperCase(),
            score: hideDraftScores ? undefined : score.scoreB ?? undefined,
            overs: hideDraftScores ? undefined : score.oversB ?? undefined,
          },
          status: isLiveScorecard ? "LIVE" : match.status,
          venue: match.venue ?? match.tournament.name,
          scheduledAt: formatDate(match.scheduledAt),
          result: match.resultNote ?? null,
          winner: match.winner ? match.winner.name : null,
          scoreA: hideDraftScores ? undefined : score.scoreA ?? undefined,
          scoreB: hideDraftScores ? undefined : score.scoreB ?? undefined,
          overs: hideDraftScores ? undefined : score.oversB ?? undefined,
          chase: hideDraftScores ? null : score.chase,
        };
      }),
      total: ordered.length,
    });
  } catch (error) {
    next(error);
  }
});

publicRouter.get("/matches/:id", async (req, res, next) => {
  try {
    const match = await prisma.match.findUnique({
      where: { id: req.params.id },
      include: {
        tournament: { select: { id: true, name: true, slug: true } },
        teamA: { select: { id: true, name: true, shortName: true } },
        teamB: { select: { id: true, name: true, shortName: true } },
        winner: { select: { id: true, name: true, shortName: true } },
        playerOfMatch: { select: { id: true, firstName: true, lastName: true, displayName: true } },
        innings: {
          orderBy: { inningsNumber: "asc" },
          include: {
            battingTeam: { select: { id: true, name: true, shortName: true } },
            bowlingTeam: { select: { id: true, name: true, shortName: true } },
            battingEntries: {
              orderBy: { battingPosition: "asc" },
              include: {
                player: { select: { id: true, firstName: true, lastName: true, displayName: true } },
                bowler: { select: { id: true, firstName: true, lastName: true, displayName: true } },
                fielder: { select: { id: true, firstName: true, lastName: true, displayName: true } },
              },
            },
            bowlingEntries: {
              include: {
                player: { select: { id: true, firstName: true, lastName: true, displayName: true } },
              },
            },
          },
        },
      },
    });

    if (!match) {
      return res.status(404).json({ error: "NOT_FOUND", message: "Match not found." });
    }

    // Persisted scorecard first; the draft is only a fallback for a match that
    // has not been finalised yet.
    const hasPersistedEntries = match.innings.some(
      (innings) => innings.battingEntries.length > 0 || innings.bowlingEntries.length > 0,
    );

    const persistedInnings = match.innings.map((innings) => ({
      team: innings.battingTeam.name,
      teamId: innings.battingTeamId,
      battingTeamId: innings.battingTeamId,
      bowlingTeamId: innings.bowlingTeamId,
      runs: innings.runs,
      wickets: innings.wickets,
      overs: oversLabel(innings.legalBalls),
      batting: innings.battingEntries.map((entry) => ({
        name: playerName(entry.player),
        playerId: entry.player.id,
        dismissal: dismissalText(entry),
        runs: entry.runs,
        balls: entry.balls,
        fours: entry.fours,
        sixes: entry.sixes,
        strikeRate: entry.balls > 0 ? (entry.runs / entry.balls) * 100 : 0,
      })),
      bowling: innings.bowlingEntries.map((entry) => ({
        name: playerName(entry.player),
        playerId: entry.player.id,
        overs: oversLabel(entry.legalBalls),
        maidens: entry.maidens,
        runs: entry.runsConceded,
        wickets: entry.wickets,
        economy: entry.legalBalls > 0 ? (entry.runsConceded / entry.legalBalls) * 6 : 0,
      })),
    }));

    const payload = match.draftData as
      | {
          innings?: Array<{
            team?: string;
            runs?: number;
            wickets?: number;
            overs?: string;
            batting?: Array<{
              name?: string;
              dismissal?: string;
              runs?: number;
              balls?: number;
              fours?: number;
              sixes?: number;
              strikeRate?: number;
            }>;
            bowling?: Array<{
              name?: string;
              overs?: string;
              maidens?: number;
              runs?: number;
              wickets?: number;
              economy?: number;
            }>;
          }>;
        }
      | null;

    const draftInnings = (payload?.innings ?? []).map((entry) => ({
      team: entry.team ?? "",
      runs: entry.runs ?? 0,
      wickets: entry.wickets ?? 0,
      overs: entry.overs ?? "0.0",
      batting: (entry.batting ?? []).map((batter) => ({
        name: batter.name ?? "Unnamed",
        dismissal: batter.dismissal ?? "NOT_OUT",
        runs: batter.runs ?? 0,
        balls: batter.balls ?? 0,
        fours: batter.fours ?? 0,
        sixes: batter.sixes ?? 0,
        strikeRate: batter.strikeRate ?? 0,
      })),
      bowling: (entry.bowling ?? []).map((bowler) => ({
        name: bowler.name ?? "Unnamed",
        overs: bowler.overs ?? "0.0",
        maidens: bowler.maidens ?? 0,
        runs: bowler.runs ?? 0,
        wickets: bowler.wickets ?? 0,
        economy: bowler.economy ?? 0,
      })),
    }));

    const innings = hasPersistedEntries
      ? persistedInnings
      : draftInnings.length > 0
        ? draftInnings
        : persistedInnings;

    const score = normalizeMatchScorecard({
      draftData: hasPersistedEntries ? undefined : payload ?? undefined,
      oversPerInnings: match.oversPerInnings,
      innings: innings as any,
      teamA: match.teamA,
      teamB: match.teamB,
    });

    const [settings, matchNumbers] = await Promise.all([
      loadSystemSettings(),
      loadMatchNumberMap([match.tournament.id]),
    ]);
    // Persisted live facts must not bypass the admin's privacy setting: hide
    // scores for any fixture that has not finished yet.
    const hideDraftScores =
      !settings.showLiveScoresPublicly &&
      (match.status === "LIVE" || match.status === "SCHEDULED");

    return res.json({
      id: match.id,
      matchNumber: matchNumbers.get(match.id) ?? "M-001",
      tournament: match.tournament.name,
      tournamentSlug: match.tournament.slug,
      teamA: {
        name: match.teamA.name,
        short: match.teamA.shortName ?? match.teamA.name.slice(0, 3).toUpperCase(),
        score: hideDraftScores ? undefined : score.scoreA ?? undefined,
        overs: hideDraftScores ? undefined : score.oversA ?? undefined,
      },
      teamB: {
        name: match.teamB.name,
        short: match.teamB.shortName ?? match.teamB.name.slice(0, 3).toUpperCase(),
        score: hideDraftScores ? undefined : score.scoreB ?? undefined,
        overs: hideDraftScores ? undefined : score.oversB ?? undefined,
      },
      status: match.status,
      venue: match.venue ?? match.tournament.name,
      scheduledAt: formatDate(match.scheduledAt),
      result: match.resultNote ?? null,
      winner: match.winner ? match.winner.name : null,
      playerOfMatch: match.playerOfMatch ? playerName(match.playerOfMatch) : null,
      innings: hideDraftScores ? [] : innings,
    });
  } catch (error) {
    next(error);
  }
});

publicRouter.get("/leaderboards", async (_req, res, next) => {
  try {
    const players = await prisma.player.findMany({
      where: { mergedIntoId: null, isActive: true },
      include: {
        statCache: true,
        memberships: { where: { leftAt: null }, include: { team: true } },
      },
      orderBy: [{ lastName: "asc" }],
    });

    const batting = players
      .map((player) => {
        const cache = player.statCache;
        const innings = Number(cache?.battingInnings ?? 0);
        const notOuts = Number(cache?.notOuts ?? 0);
        const runs = Number(cache?.runs ?? 0);
        const balls = Number(cache?.ballsFaced ?? 0);
        const dismissals = Math.max(innings - notOuts, 0);
        return {
          ...player,
          innings,
          runs,
          matches: Number(cache?.matchesPlayed ?? 0),
          average: dismissals > 0 ? runs / dismissals : runs > 0 ? runs : null,
          strikeRate: balls > 0 ? (runs / balls) * 100 : null,
        };
      })
      // A batter who has faced a ball belongs on the board even before scoring
      // a run; filtering on runs alone would leave the board empty after a dot.
      .filter((player) => player.innings > 0)
      .sort((a, b) => b.runs - a.runs || b.matches - a.matches)
      .slice(0, 5)
      .map((player) => ({
        name: playerName(player),
        team: player.memberships[0]?.team?.name ?? "Free Agent",
        runs: player.runs,
        matches: player.matches,
        average: player.average,
        strikeRate: player.strikeRate,
        slug: `${slugify(playerName(player))}-${player.id.slice(0, 6)}`,
      }));

    const bowling = players
      .map((player) => {
        const cache = player.statCache;
        const wickets = Number(cache?.wickets ?? 0);
        const conceded = Number(cache?.runsConceded ?? 0);
        const balls = Number(cache?.bowlingBalls ?? 0);
        return {
          ...player,
          innings: Number(cache?.bowlingInnings ?? 0),
          wickets,
          matches: Number(cache?.matchesPlayed ?? 0),
          average: wickets > 0 ? conceded / wickets : null,
          economy: balls > 0 ? (conceded / balls) * 6 : null,
        };
      })
      // Same rule for bowlers: one ball bowled is enough to appear, even with
      // no wicket yet.
      .filter((player) => player.innings > 0)
      .sort((a, b) => b.wickets - a.wickets || b.matches - a.matches)
      .slice(0, 5)
      .map((player) => ({
        name: playerName(player),
        team: player.memberships[0]?.team?.name ?? "Free Agent",
        wickets: player.wickets,
        matches: player.matches,
        average: player.average,
        economy: player.economy,
        slug: `${slugify(playerName(player))}-${player.id.slice(0, 6)}`,
      }));

    const fielding = players
      .map((player) => ({
        name: playerName(player),
        team: player.memberships[0]?.team?.name ?? "Free Agent",
        dismissals: Number((player.statCache?.catches ?? 0) + (player.statCache?.stumpings ?? 0) + (player.statCache?.runOutsDirect ?? 0) + (player.statCache?.runOutsAssisted ?? 0)),
        slug: `${slugify(playerName(player))}-${player.id.slice(0, 6)}`,
      }))
      .filter((player) => player.dismissals > 0)
      .sort((a, b) => b.dismissals - a.dismissals)
      .slice(0, 5);

    return res.json({ batting, bowling, fielding });
  } catch (error) {
    next(error);
  }
});

publicRouter.get("/summary", async (_req, res, next) => {
  try {
    const [tournaments, teams, players, liveMatches] = await Promise.all([
      prisma.tournament.count(),
      prisma.team.count(),
      prisma.player.count({ where: { mergedIntoId: null, isActive: true } }),
      prisma.match.count({ where: { status: "LIVE" } }),
    ]);

    return res.json({
      tournaments,
      teams,
      players,
      liveMatches,
    });
  } catch (error) {
    next(error);
  }
});
