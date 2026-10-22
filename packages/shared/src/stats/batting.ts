import type { DismissalType } from "../enums";
import { isBattingInnings, isInningsWicket } from "../enums";

// ---------------------------------------------------------------------------
// Batting statistics (Section 7). All functions are pure: they fold raw
// fact rows into aggregates and derive rates. Null means "cannot be
// computed" and the UI renders "-".
// ---------------------------------------------------------------------------

export interface BattingFact {
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  dismissalType: DismissalType;
}

export interface BattingAgg {
  /** Innings where the player actually batted (DID_NOT_BAT excluded). */
  inningsBatted: number;
  notOuts: number;
  /** Innings dismissed - the average denominator (not-out & retired hurt excluded). */
  dismissals: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  fifties: number;
  hundreds: number;
  highScore: number;
  highScoreNotOut: boolean;
}

export const EMPTY_BATTING_AGG: BattingAgg = {
  inningsBatted: 0,
  notOuts: 0,
  dismissals: 0,
  runs: 0,
  balls: 0,
  fours: 0,
  sixes: 0,
  fifties: 0,
  hundreds: 0,
  highScore: 0,
  highScoreNotOut: false,
};

export function foldBatting(facts: BattingFact[]): BattingAgg {
  const agg: BattingAgg = { ...EMPTY_BATTING_AGG };
  let bestScore = -1;
  let bestNotOut = false;

  for (const f of facts) {
    if (!isBattingInnings(f.dismissalType)) continue;
    agg.inningsBatted += 1;
    if (f.dismissalType === "NOT_OUT" || f.dismissalType === "RETIRED_HURT") agg.notOuts += 1;
    if (isInningsWicket(f.dismissalType)) agg.dismissals += 1;
    agg.runs += f.runs;
    agg.balls += f.balls;
    agg.fours += f.fours;
    agg.sixes += f.sixes;
    if (f.runs >= 100) agg.hundreds += 1;
    else if (f.runs >= 50) agg.fifties += 1;
    if (f.runs > bestScore) {
      bestScore = f.runs;
      bestNotOut = f.dismissalType === "NOT_OUT" || f.dismissalType === "RETIRED_HURT";
    } else if (f.runs === bestScore && bestScore >= 0) {
      // Prefer the not-out version of the highest score for the "*" marker.
      const wasNotOut = f.dismissalType === "NOT_OUT" || f.dismissalType === "RETIRED_HURT";
      if (wasNotOut) bestNotOut = true;
    }
  }

  agg.highScore = bestScore < 0 ? 0 : bestScore;
  agg.highScoreNotOut = bestNotOut;
  return agg;
}

/** runs / dismissals; null when never dismissed (renders "-"). */
export function battingAverage(runs: number, dismissals: number): number | null {
  if (dismissals <= 0) return null;
  return runs / dismissals;
}

/** runs / balls * 100; null when no balls recorded (renders "-"). */
export function battingStrikeRate(runs: number, balls: number): number | null {
  if (balls <= 0) return null;
  return (runs / balls) * 100;
}

/** "40*" when not out, plain number otherwise. */
export function formatHighScore(agg: { highScore: number; highScoreNotOut: boolean; inningsBatted?: number }): string {
  if (agg.highScore === 0 && (agg.inningsBatted ?? 0) === 0) return "-";
  return agg.highScoreNotOut ? `${agg.highScore}*` : `${agg.highScore}`;
}
