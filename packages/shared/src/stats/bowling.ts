import { decimalOvers, formatOvers } from "../overs";

// ---------------------------------------------------------------------------
// Bowling statistics (Section 7). Overs are stored as legal balls; every
// displayed figure is derived.
// ---------------------------------------------------------------------------

export interface BowlingFact {
  legalBalls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
}

export interface BowlingFigures {
  wickets: number;
  runsConceded: number;
}

export interface BowlingAgg {
  inningsBowled: number;
  balls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  /** Best single-innings figures: most wickets, then fewest runs. */
  best: BowlingFigures | null;
}

export const EMPTY_BOWLING_AGG: BowlingAgg = {
  inningsBowled: 0,
  balls: 0,
  maidens: 0,
  runsConceded: 0,
  wickets: 0,
  best: null,
};

/** Best figures comparator: more wickets wins; fewer runs breaks ties. */
export function compareFigures(a: BowlingFigures, b: BowlingFigures): number {
  if (a.wickets !== b.wickets) return b.wickets - a.wickets;
  return a.runsConceded - b.runsConceded;
}

export function foldBowling(facts: BowlingFact[]): BowlingAgg {
  const agg: BowlingAgg = { ...EMPTY_BOWLING_AGG };
  for (const f of facts) {
    agg.inningsBowled += 1;
    agg.balls += f.legalBalls;
    agg.maidens += f.maidens;
    agg.runsConceded += f.runsConceded;
    agg.wickets += f.wickets;
    const figures = { wickets: f.wickets, runsConceded: f.runsConceded };
    if (!agg.best || compareFigures(figures, agg.best) < 0) agg.best = figures;
  }
  return agg;
}

/** runs conceded / wickets; null when no wickets (renders "-"). */
export function bowlingAverage(runsConceded: number, wickets: number): number | null {
  if (wickets <= 0) return null;
  return runsConceded / wickets;
}

/** runs conceded per over (decimal overs from legal balls). */
export function economyRate(runsConceded: number, balls: number, ballsPerOver = 6): number | null {
  if (balls <= 0) return null;
  return runsConceded / decimalOvers(balls, ballsPerOver);
}

/** legal balls / wickets; null when no wickets (renders "-"). */
export function bowlingStrikeRate(balls: number, wickets: number): number | null {
  if (wickets <= 0) return null;
  return balls / wickets;
}

/** "2/18" style display; "-" when the bowler never bowled. */
export function formatFigures(figures: BowlingFigures | null, bowled: boolean): string {
  if (!figures) return bowled ? "0/0" : "-";
  return `${figures.wickets}/${figures.runsConceded}`;
}

export function formatBowlingOvers(balls: number, ballsPerOver = 6): string {
  if (balls <= 0) return "0.0";
  return formatOvers(balls, ballsPerOver);
}
