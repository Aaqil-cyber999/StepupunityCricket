import type { MatchStatus, ResultType } from "./enums";

// ---------------------------------------------------------------------------
// Standings (Section 7): configurable points, tie-breakers
// (points -> wins -> net run rate -> head-to-head), NRR with the all-out
// full-quota rule, and the played-counting rules for tie/no-result/
// abandoned matches. TOTALS_ONLY matches contribute innings totals here
// (team results) but never touch player aggregates - those live elsewhere.
// ---------------------------------------------------------------------------

export interface StandingsInningsFact {
  battingTeamId: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  /** True when ball counts are unknown (legacy totals-only rows) -> use quota. */
  ballsUnknown?: boolean;
}

export interface StandingsMatchFact {
  matchId: string;
  status: MatchStatus;
  resultType: ResultType | null;
  winnerTeamId: string | null;
  teamAId: string;
  teamBId: string;
  innings: StandingsInningsFact[];
}

export interface StandingsConfig {
  pointsForWin: number;
  pointsForTie: number;
  pointsForNoResult: number;
  nrrEnabled: boolean;
  countTiedMatchesAsPlayed: boolean;
  countNoResultMatchesAsPlayed: boolean;
  playersPerSide: number;
  oversPerInnings: number;
  ballsPerOver: number;
}

export interface StandingRow {
  teamId: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  runsFor: number;
  ballsFor: number;
  runsAgainst: number;
  ballsAgainst: number;
  nrr: number | null;
}

interface Decision {
  countedAsPlayed: boolean;
  pointsA: number;
  pointsB: number;
  winnerTeamId: string | null;
  isTie: boolean;
  isNoResult: boolean;
}

function isFinished(status: MatchStatus): boolean {
  return status === "COMPLETED" || status === "NO_RESULT";
}

function decide(m: StandingsMatchFact, cfg: StandingsConfig): Decision | null {
  if (m.status === "ABANDONED" || m.status === "CANCELLED" || m.status === "SCHEDULED") {
    return null;
  }

  const anyPlay = m.innings.some((i) => i.legalBalls > 0);

  // Live fixtures count as played and feed the run/NRR columns as soon as the
  // first legal ball is recorded, but no points or wins exist until a result.
  if (m.status === "LIVE") {
    if (!anyPlay) return null;
    return {
      countedAsPlayed: true,
      pointsA: 0,
      pointsB: 0,
      winnerTeamId: null,
      isTie: false,
      isNoResult: false,
    };
  }

  if (!isFinished(m.status)) return null;

  switch (m.resultType) {
    case "WIN":
    case "FORFEIT":
    case "SUPER_OVER": {
      const winner = m.winnerTeamId;
      const pointsFor = winner ? cfg.pointsForWin : 0;
      return {
        countedAsPlayed: true,
        pointsA: winner === m.teamAId ? pointsFor : 0,
        pointsB: winner === m.teamBId ? pointsFor : 0,
        winnerTeamId: winner ?? null,
        isTie: false,
        isNoResult: false,
      };
    }
    case "TIE": {
      const counted = cfg.countTiedMatchesAsPlayed;
      return {
        countedAsPlayed: counted,
        pointsA: counted ? cfg.pointsForTie : 0,
        pointsB: counted ? cfg.pointsForTie : 0,
        winnerTeamId: null,
        isTie: true,
        isNoResult: false,
      };
    }
    case "NO_RESULT": {
      const counted = cfg.countNoResultMatchesAsPlayed && anyPlay;
      return {
        countedAsPlayed: counted,
        pointsA: counted ? cfg.pointsForNoResult : 0,
        pointsB: counted ? cfg.pointsForNoResult : 0,
        winnerTeamId: null,
        isTie: false,
        isNoResult: true,
      };
    }
    case "ABANDONED":
      return null;
    default: {
      // Some completed matches are recorded with a winner before the resultType is
      // populated, especially while the match is being finalized. Count those as a
      // regular win so standings update immediately as soon as a result exists.
      if (m.status === "COMPLETED" && m.winnerTeamId) {
        const pointsFor = cfg.pointsForWin;
        return {
          countedAsPlayed: true,
          pointsA: m.winnerTeamId === m.teamAId ? pointsFor : 0,
          pointsB: m.winnerTeamId === m.teamBId ? pointsFor : 0,
          winnerTeamId: m.winnerTeamId,
          isTie: false,
          isNoResult: false,
        };
      }
      return null;
    }
  }
}

function effectiveBalls(i: StandingsInningsFact, cfg: StandingsConfig): number {
  const quota = cfg.oversPerInnings * cfg.ballsPerOver;
  const allOut = i.wickets >= cfg.playersPerSide - 1;
  if (i.ballsUnknown) return quota;
  if (allOut) return quota; // all-out innings count as the full quota (Section 7)
  return i.legalBalls;
}

function emptyRow(teamId: string): StandingRow {
  return {
    teamId,
    played: 0,
    won: 0,
    lost: 0,
    tied: 0,
    noResult: 0,
    points: 0,
    runsFor: 0,
    ballsFor: 0,
    runsAgainst: 0,
    ballsAgainst: 0,
    nrr: null,
  };
}

function accumulate(row: StandingRow, m: StandingsMatchFact, d: Decision, cfg: StandingsConfig): void {
  if (d.countedAsPlayed) {
    row.played += 1;
    if (d.winnerTeamId === row.teamId) row.won += 1;
    else if (d.winnerTeamId) row.lost += 1;
    else if (d.isTie) row.tied += 1;
    else if (d.isNoResult) row.noResult += 1;
    row.points += m.teamAId === row.teamId ? d.pointsA : d.pointsB;
  }

  for (const inn of m.innings) {
    const balls = effectiveBalls(inn, cfg);
    if (inn.battingTeamId === row.teamId) {
      row.runsFor += inn.runs;
      row.ballsFor += balls;
    } else {
      row.runsAgainst += inn.runs;
      row.ballsAgainst += balls;
    }
  }
}

function computeNrr(row: StandingRow, cfg: StandingsConfig): number | null {
  if (!cfg.nrrEnabled) return null;

  const legalBallsFor = row.ballsFor;
  const legalBallsAgainst = row.ballsAgainst;

  if (legalBallsFor === 0 && legalBallsAgainst === 0) return null;

  const oversFor = legalBallsFor / cfg.ballsPerOver;
  const oversAgainst = legalBallsAgainst / cfg.ballsPerOver;
  const forRate = oversFor === 0 ? 0 : row.runsFor / oversFor;
  const againstRate = oversAgainst === 0 ? 0 : row.runsAgainst / oversAgainst;

  return forRate - againstRate;
}

/**
 * Compute the standings table for a set of teams and matches.
 * `teamNames` is only used to make the final head-to-head tie-break stable.
 */
export function computeStandings(
  matches: StandingsMatchFact[],
  teamIds: string[],
  cfg: StandingsConfig,
  teamNames: Record<string, string> = {},
): StandingRow[] {
  const rows = new Map<string, StandingRow>();
  for (const id of teamIds) rows.set(id, emptyRow(id));

  const decided = matches
    .map((m) => ({ m, d: decide(m, cfg) }))
    .filter((x): x is { m: StandingsMatchFact; d: Decision } => x.d !== null);

  for (const { m, d } of decided) {
    for (const teamId of [m.teamAId, m.teamBId]) {
      const row = rows.get(teamId);
      if (row) accumulate(row, m, d, cfg);
    }
  }

  const table = [...rows.values()];
  for (const row of table) row.nrr = computeNrr(row, cfg);

  // --- tie-breakers: points, wins, NRR, head-to-head, name ---------------
  const nrrValue = (r: StandingRow) => (r.nrr ?? 0);

  table.sort((a, b) => {
    if (a.points !== b.points) return b.points - a.points;
    if (a.won !== b.won) return b.won - a.won;
    const na = nrrValue(a);
    const nb = nrrValue(b);
    if (na !== nb) return nb - na;
    const hh = headToHead(a, b, decided, cfg);
    if (hh !== 0) return hh;
    const nameA = teamNames[a.teamId] ?? a.teamId;
    const nameB = teamNames[b.teamId] ?? b.teamId;
    return nameA.localeCompare(nameB);
  });

  return table;
}

/** Positive when a should rank above b based on matches between them. */
function headToHead(
  a: StandingRow,
  b: StandingRow,
  decided: Array<{ m: StandingsMatchFact; d: Decision }>,
  _cfg: StandingsConfig,
): number {
  let pointsA = 0;
  let pointsB = 0;
  let winsA = 0;
  let winsB = 0;
  for (const { m, d } of decided) {
    const pair = [m.teamAId, m.teamBId];
    if (!(pair.includes(a.teamId) && pair.includes(b.teamId))) continue;
    if (!d.countedAsPlayed) continue;
    pointsA += m.teamAId === a.teamId ? d.pointsA : d.pointsB;
    pointsB += m.teamAId === b.teamId ? d.pointsA : d.pointsB;
    if (d.winnerTeamId === a.teamId) winsA += 1;
    if (d.winnerTeamId === b.teamId) winsB += 1;
  }
  if (pointsA !== pointsB) return pointsB - pointsA;
  if (winsA !== winsB) return winsB - winsA;
  return 0;
}
