import type { MarginType, ResultType } from "./enums";
import type { InningsDraft, InningsTotals } from "./scoring";
import { computeInningsTotals } from "./scoring";

// ---------------------------------------------------------------------------
// Auto-derivation of a match result from its innings (Section 6). Returns
// null when the scorecard alone cannot decide the outcome - the scorer must
// then supply a manual override (rain, forfeits, rule adjustments).
// ---------------------------------------------------------------------------

export interface DerivedResult {
  resultType: Extract<ResultType, "WIN" | "TIE">;
  winnerTeamId: string | null;
  marginType: MarginType | null;
  marginValue: number | null;
  resultNote: string;
}

export interface ResultContext {
  playersPerSide: number;
  oversPerInnings: number;
  ballsPerOver: number;
  /** Optional display names so result notes read naturally. */
  teamNames?: Record<string, string>;
}

function nameOf(ctx: ResultContext, teamId: string): string {
  return ctx.teamNames?.[teamId] ?? "The team";
}

function isInningsComplete(
  runs: number,
  wickets: number,
  legalBalls: number,
  firstInningsRuns: number,
  ctx: ResultContext,
): { complete: boolean; allOut: boolean } {
  const quota = ctx.oversPerInnings * ctx.ballsPerOver;
  const allOut = wickets >= ctx.playersPerSide - 1;
  const targetReached = runs > firstInningsRuns;
  const quotaReached = legalBalls >= quota;
  return { complete: allOut || quotaReached || targetReached, allOut };
}

/**
 * Derive the result of a two-innings match.
 * - chasing side ahead -> won by wickets
 * - scores level and innings complete -> tie
 * - first side ahead and chase complete -> won by runs
 * - any other state (chase interrupted) -> null (manual override needed)
 */
export function deriveResult(
  innings1: InningsDraft | { totals: InningsTotals; battingTeamId: string; bowlingTeamId: string },
  innings2: InningsDraft | { totals: InningsTotals; battingTeamId: string; bowlingTeamId: string } | null,
  ctx: ResultContext,
): DerivedResult | null {
  const t1 =
    "totals" in innings1 ? innings1.totals : computeInningsTotals(innings1);
  const bat1 = innings1.battingTeamId;
  const bowl1 = innings1.bowlingTeamId;

  if (!innings2) return null;
  const t2 = "totals" in innings2 ? innings2.totals : computeInningsTotals(innings2);
  const bat2 = innings2.battingTeamId;
  const _bowl2 = innings2.bowlingTeamId; // kept for API compatibility

  if (bat2 !== bowl1) return null; // second innings not set up correctly

  const chase = isInningsComplete(t2.totalRuns, t2.wickets, t2.legalBalls, t1.totalRuns, ctx);
  const wicketsLeft = ctx.playersPerSide - 1 - t2.wickets;

  if (t2.totalRuns > t1.totalRuns) {
    return {
      resultType: "WIN",
      winnerTeamId: bat2,
      marginType: "WICKETS",
      marginValue: Math.max(0, wicketsLeft),
      resultNote: `${nameOf(ctx, bat2)} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}`,
    };
  }

  if (t2.totalRuns === t1.totalRuns) {
    if (chase.complete) {
      return {
        resultType: "TIE",
        winnerTeamId: null,
        marginType: null,
        marginValue: null,
        resultNote: "Match tied",
      };
    }
    return null;
  }

  // First innings side ahead.
  if (chase.complete) {
    const margin = t1.totalRuns - t2.totalRuns;
    return {
      resultType: "WIN",
      winnerTeamId: bat1,
      marginType: "RUNS",
      marginValue: margin,
      resultNote: `${nameOf(ctx, bat1)} won by ${margin} run${margin === 1 ? "" : "s"}`,
    };
  }
  return null;
}

/**
 * Result facts consumed by standings: what to publish for a finalized
 * match when no manual override exists.
 */
export function resolveResult(
  derived: DerivedResult | null,
  override: {
    resultType: ResultType;
    winnerTeamId?: string | null;
    marginType?: MarginType | null;
    marginValue?: number | null;
    resultNote?: string | null;
  } | null,
): { resultType: ResultType; winnerTeamId: string | null; marginType: MarginType | null; marginValue: number | null; resultNote: string | null } | null {
  if (override) {
    return {
      resultType: override.resultType,
      winnerTeamId: override.winnerTeamId ?? null,
      marginType: override.marginType ?? null,
      marginValue: override.marginValue ?? null,
      resultNote: override.resultNote ?? null,
    };
  }
  if (!derived) return null;
  return {
    resultType: derived.resultType,
    winnerTeamId: derived.winnerTeamId,
    marginType: derived.marginType,
    marginValue: derived.marginValue,
    resultNote: derived.resultNote,
  };
}
