import type { DismissalType } from "../enums";

// ---------------------------------------------------------------------------
// Fielding statistics - DERIVED from dismissal records so they can never
// drift (Section 5). No separate counter table exists.
//
// Credit rules (decision #8 in /docs/decisions.md):
//   catch       - CAUGHT, credited to fielderId (a wicketkeeper catch counts)
//   stumping    - STUMPED, credited to fielderId (the keeper)
//   run-out     - RUN_OUT: fielderId = direct (finishing fielder),
//                 secondFielderId = assisted
// ---------------------------------------------------------------------------

export interface DismissalFact {
  playerId: string; // the dismissed batter (needed only for context)
  dismissalType: DismissalType;
  fielderId?: string | null;
  secondFielderId?: string | null;
}

export interface FieldingAgg {
  catches: number;
  stumpings: number;
  runOutsDirect: number;
  runOutsAssisted: number;
}

export const EMPTY_FIELDING_AGG: FieldingAgg = {
  catches: 0,
  stumpings: 0,
  runOutsDirect: 0,
  runOutsAssisted: 0,
};

export function runOutsTotal(agg: FieldingAgg): number {
  return agg.runOutsDirect + agg.runOutsAssisted;
}

/** Derive one player's fielding stats from every dismissal they were involved in. */
export function foldFielding(playerId: string, facts: DismissalFact[]): FieldingAgg {
  const agg: FieldingAgg = { ...EMPTY_FIELDING_AGG };
  for (const f of facts) {
    switch (f.dismissalType) {
      case "CAUGHT":
        if (f.fielderId === playerId) agg.catches += 1;
        break;
      case "STUMPED":
        if (f.fielderId === playerId) agg.stumpings += 1;
        break;
      case "RUN_OUT":
        if (f.fielderId === playerId) agg.runOutsDirect += 1;
        if (f.secondFielderId === playerId) agg.runOutsAssisted += 1;
        break;
      default:
        break;
    }
  }
  return agg;
}
