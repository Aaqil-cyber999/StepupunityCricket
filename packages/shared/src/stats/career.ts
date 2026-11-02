import type { DataCompleteness, MatchStatus, ResultType } from "../enums";
import type { SystemSettings } from "../settings";
import type { BattingAgg, BattingFact } from "./batting";
import { EMPTY_BATTING_AGG, foldBatting } from "./batting";
import type { BowlingAgg, BowlingFact } from "./bowling";
import { EMPTY_BOWLING_AGG, foldBowling } from "./bowling";
import type { DismissalFact, FieldingAgg } from "./fielding";
import { EMPTY_FIELDING_AGG, foldFielding } from "./fielding";

// ---------------------------------------------------------------------------
// Career aggregation (Section 4). One pure function folds every fact a
// player owns - across ALL tournaments and teams - into the rebuildable
// cache shape. The admin "rebuild all stats" command and the finalize
// transaction both call this function, so cache == recomputation by
// construction (verified by tests).
// ---------------------------------------------------------------------------

export interface CareerMatchInfo {
  matchId: string;
  /** The player's team in that match (teams change every tournament). */
  teamId: string;
  status: MatchStatus;
  resultType: ResultType | null;
  winnerTeamId: string | null;
  dataCompleteness: DataCompleteness;
  /** Legal balls bowled across both innings (NO_RESULT "was play possible" rule). */
  legalBallsBowled: number;
  playerOfMatch: boolean;
}

export interface CareerInput {
  /** The player the cache belongs to (fielding credits are folded for them). */
  playerId: string;
  matches: CareerMatchInfo[];
  batting: (BattingFact & { matchId: string })[];
  bowling: (BowlingFact & { matchId: string })[];
  /** Dismissals from those matches; only rows crediting the player contribute. */
  dismissals: (DismissalFact & { matchId: string })[];
}

export interface PlayerCareerStats {
  matchesPlayed: number;
  wins: number;
  playerOfMatchCount: number;
  batting: BattingAgg;
  bowling: BowlingAgg;
  fielding: FieldingAgg;
}

export const EMPTY_CAREER_STATS: PlayerCareerStats = {
  matchesPlayed: 0,
  wins: 0,
  playerOfMatchCount: 0,
  batting: { ...EMPTY_BATTING_AGG },
  bowling: { ...EMPTY_BOWLING_AGG },
  fielding: { ...EMPTY_FIELDING_AGG },
};

/** Does this match count towards "played" (Section 7)? */
export function countsAsPlayed(m: CareerMatchInfo, settings: SystemSettings): boolean {
  if (m.status === "ABANDONED" || m.status === "CANCELLED") return false;
  if (m.status === "SCHEDULED") return false;
  // A LIVE fixture already has real balls, runs and wickets. Counting it as
  // played keeps career stats and leaderboards moving during the chase; wins
  // and player-of-the-match only appear once a result is recorded.
  if (m.status === "LIVE") return true;
  // Finished states: COMPLETED and NO_RESULT.
  switch (m.resultType) {
    case "WIN":
    case "FORFEIT":
    case "SUPER_OVER":
      return true;
    case "TIE":
      return settings.countTiedMatchesAsPlayed;
    case "NO_RESULT":
      return settings.countNoResultMatchesAsPlayed && m.legalBallsBowled > 0;
    case "ABANDONED":
      return false;
    default:
      return false;
  }
}

/** Do full-scorecard entries from this match feed batting/bowling aggregates? */
export function countsForEntries(m: CareerMatchInfo): boolean {
  return (
    (m.status === "COMPLETED" || m.status === "LIVE") &&
    m.dataCompleteness !== "TOTALS_ONLY"
  );
}

export function computeCareer(input: CareerInput, settings: SystemSettings): PlayerCareerStats {
  const seen = new Set<string>();
  let matchesPlayed = 0;
  let wins = 0;
  let playerOfMatchCount = 0;

  for (const m of input.matches) {
    if (seen.has(m.matchId) || !countsAsPlayed(m, settings)) continue;
    seen.add(m.matchId);
    matchesPlayed += 1;
    if (m.winnerTeamId && m.winnerTeamId === m.teamId) wins += 1;
    if (m.playerOfMatch) playerOfMatchCount += 1;
  }

  const entryMatchIds = new Set(input.matches.filter(countsForEntries).map((m) => m.matchId));
  const battingFacts = input.batting.filter((f) => entryMatchIds.has(f.matchId));
  const bowlingFacts = input.bowling.filter((f) => entryMatchIds.has(f.matchId));
  const dismissalFacts = input.dismissals.filter((f) => entryMatchIds.has(f.matchId));

  return {
    matchesPlayed,
    wins,
    playerOfMatchCount,
    batting: foldBatting(battingFacts),
    bowling: foldBowling(bowlingFacts),
    fielding: foldFielding(input.playerId, dismissalFacts),
  };
}
