import type { SystemSettings } from "../settings";
import { battingAverage, battingStrikeRate } from "./batting";
import type { PlayerCareerStats } from "./career";
import { bowlingAverage, economyRate } from "./bowling";

// ---------------------------------------------------------------------------
// Leaderboards (Sections 7/11). Pure ranking over career stats with the
// configurable qualification thresholds. Metrics where the value cannot be
// computed (zero divisor) or the minimums are not met are excluded from the
// ranked list and reported in `note`.
// ---------------------------------------------------------------------------

export const leaderboardMetrics = [
  "MOST_RUNS",
  "MOST_WICKETS",
  "BEST_BATTING_AVERAGE",
  "BEST_BOWLING_AVERAGE",
  "BEST_STRIKE_RATE",
  "BEST_ECONOMY",
  "MOST_CATCHES",
  "MOST_STUMPINGS",
  "MOST_RUN_OUTS",
  "MOST_PLAYER_OF_MATCH",
  "MOST_FIFTIES",
  "MOST_HUNDREDS",
] as const;

export type LeaderboardMetric = (typeof leaderboardMetrics)[number];

export interface LeaderboardCareer {
  playerId: string;
  stats: PlayerCareerStats;
}

export interface LeaderboardRow extends LeaderboardCareer {
  value: number;
  rank: number;
}

export interface LeaderboardResult {
  rows: LeaderboardRow[];
  /** Players excluded because of qualification minimums or uncomputable value. */
  excluded: number;
  note: string | null;
}

/** Lower is better for these metrics. */
const ASCENDING: ReadonlySet<LeaderboardMetric> = new Set([
  "BEST_BOWLING_AVERAGE",
  "BEST_ECONOMY",
]);

export function metricValue(
  stats: PlayerCareerStats,
  metric: LeaderboardMetric,
  ballsPerOver: number,
): number | null {
  const b = stats.batting;
  const bw = stats.bowling;
  switch (metric) {
    case "MOST_RUNS":
      return b.runs;
    case "MOST_WICKETS":
      return bw.wickets;
    case "BEST_BATTING_AVERAGE":
      return battingAverage(b.runs, b.dismissals);
    case "BEST_BOWLING_AVERAGE":
      return bowlingAverage(bw.runsConceded, bw.wickets);
    case "BEST_STRIKE_RATE":
      return battingStrikeRate(b.runs, b.balls);
    case "BEST_ECONOMY":
      return economyRate(bw.runsConceded, bw.balls, ballsPerOver);
    case "MOST_CATCHES":
      return stats.fielding.catches;
    case "MOST_STUMPINGS":
      return stats.fielding.stumpings;
    case "MOST_RUN_OUTS":
      return stats.fielding.runOutsDirect + stats.fielding.runOutsAssisted;
    case "MOST_PLAYER_OF_MATCH":
      return stats.playerOfMatchCount;
    case "MOST_FIFTIES":
      return b.fifties;
    case "MOST_HUNDREDS":
      return b.hundreds;
  }
  return null;
}

/** Minimum-qualification rules (Section 8). */
function isQualified(
  stats: PlayerCareerStats,
  metric: LeaderboardMetric,
  settings: SystemSettings,
): boolean {
  switch (metric) {
    case "BEST_BATTING_AVERAGE":
      return stats.batting.inningsBatted >= settings.minInningsForAverages;
    case "BEST_BOWLING_AVERAGE":
      return stats.bowling.inningsBowled >= settings.minInningsForAverages;
    case "BEST_STRIKE_RATE":
      return stats.batting.balls >= settings.minBallsForRateRankings;
    case "BEST_ECONOMY":
      return stats.bowling.balls >= settings.minBallsForRateRankings;
    default:
      return true;
  }
}

function qualificationNote(metric: LeaderboardMetric, settings: SystemSettings): string | null {
  switch (metric) {
    case "BEST_BATTING_AVERAGE":
    case "BEST_BOWLING_AVERAGE":
      return `Minimum ${settings.minInningsForAverages} innings to qualify for average rankings.`;
    case "BEST_STRIKE_RATE":
    case "BEST_ECONOMY":
      return `Minimum ${settings.minBallsForRateRankings} balls to qualify for rate rankings.`;
    default:
      return null;
  }
}

export function buildLeaderboard(
  careers: LeaderboardCareer[],
  metric: LeaderboardMetric,
  settings: SystemSettings,
): LeaderboardResult {
  const ascending = ASCENDING.has(metric);
  const eligible: LeaderboardRow[] = [];
  let excluded = 0;

  for (const c of careers) {
    const value = metricValue(c.stats, metric, settings.ballsPerOver);
    if (value === null || !Number.isFinite(value) || !isQualified(c.stats, metric, settings)) {
      excluded += 1;
      continue;
    }
    eligible.push({ playerId: c.playerId, stats: c.stats, value, rank: 0 });
  }

  eligible.sort((a, b) => {
    if (a.value !== b.value) return ascending ? a.value - b.value : b.value - a.value;
    // Stable secondary keys: more experience first, then deterministic id.
    const aInnings = a.stats.batting.inningsBatted + a.stats.bowling.inningsBowled;
    const bInnings = b.stats.batting.inningsBatted + b.stats.bowling.inningsBowled;
    if (aInnings !== bInnings) return bInnings - aInnings;
    return a.playerId < b.playerId ? -1 : 1;
  });

  eligible.forEach((row, idx) => {
    row.rank = idx + 1;
  });

  return {
    rows: eligible,
    excluded,
    note: qualificationNote(metric, settings),
  };
}
