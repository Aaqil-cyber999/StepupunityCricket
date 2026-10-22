import type { DataCompleteness, DismissalType, TossDecision, ResultType, MarginType } from "./enums";
import { isBowlerCredited, isInningsWicket, isBattingInnings } from "./enums";
import type { ScoringRules } from "./settings";

// ---------------------------------------------------------------------------
// Scorecard-style scoring entry (Section 6): pure types, derivations and
// validations. No I/O here - the API layer persists and the UI renders.
// ---------------------------------------------------------------------------

export interface BattingRowInput {
  playerId: string;
  battingPosition: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  dismissalType: DismissalType;
  bowlerId?: string | null;
  fielderId?: string | null;
  secondFielderId?: string | null;
  dismissedAtWicket?: number | null;
}

export interface BowlingRowInput {
  playerId: string;
  legalBalls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
}

/** Totals-only innings: historical imports without ball-by-ball or row data. */
export interface TotalsOnlyInnings {
  runs: number;
  wickets: number;
  legalBalls: number;
}

export interface InningsDraft {
  battingTeamId: string;
  bowlingTeamId: string;
  /** FULL = row-based scorecard, TOTALS_ONLY = historical summary (Section 7). */
  mode?: "FULL" | "TOTALS_ONLY";
  battingRows: BattingRowInput[];
  bowlingRows: BowlingRowInput[];
  byes: number;
  legByes: number;
  penaltyRuns: number;
  /**
   * Known innings total (e.g. from a paper scorecard). When set in FULL mode
   * it must equal batting runs + extras, otherwise validation fails with
   * TOTAL_MISMATCH (Section 6 live validation).
   */
  totalRuns?: number | null;
  totalsOnly?: TotalsOnlyInnings | null;
  isDeclared?: boolean;
  targetRuns?: number | null;
}

export interface InningsTotals {
  battingRuns: number;
  extras: {
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
    penaltyRuns: number;
  };
  totalExtras: number;
  totalRuns: number;
  /** Lost wickets: every dismissal except not-out / retired hurt / DNB. */
  wickets: number;
  /** Dismissals credited to bowlers (excludes run-outs, retirements...). */
  bowlerWickets: number;
  /** Legal balls bowled (sum of bowler rows). */
  legalBalls: number;
  /** Legal balls faced (sum of batter rows). */
  ballsFaced: number;
  battersIn: number;
}

export interface ValidationIssue {
  code: string;
  message: string;
  field?: string;
}

export interface ValidationResult {
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

function issue(code: string, message: string, field?: string): ValidationIssue {
  return { code, message, field };
}

const nonNegativeInt = (n: number) => Number.isInteger(n) && n >= 0;

/** Derive every innings total from its rows (Section 5/6). */
export function computeInningsTotals(inn: InningsDraft): InningsTotals {
  if (inn.mode === "TOTALS_ONLY" && inn.totalsOnly) {
    const t = inn.totalsOnly;
    return {
      battingRuns: t.runs,
      extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penaltyRuns: 0 },
      totalExtras: 0,
      totalRuns: t.runs,
      wickets: t.wickets,
      bowlerWickets: 0,
      legalBalls: t.legalBalls,
      ballsFaced: 0,
      battersIn: 0,
    };
  }

  const battingRuns = inn.battingRows.reduce((s, r) => s + r.runs, 0);
  const wides = inn.bowlingRows.reduce((s, r) => s + r.wides, 0);
  const noBalls = inn.bowlingRows.reduce((s, r) => s + r.noBalls, 0);
  const extras = {
    wides,
    noBalls,
    byes: inn.byes,
    legByes: inn.legByes,
    penaltyRuns: inn.penaltyRuns,
  };
  const totalExtras = wides + noBalls + inn.byes + inn.legByes + inn.penaltyRuns;
  const wickets = inn.battingRows.filter((r) => isInningsWicket(r.dismissalType)).length;
  const bowlerWickets = inn.battingRows.filter((r) => isBowlerCredited(r.dismissalType)).length;
  const legalBalls = inn.bowlingRows.reduce((s, r) => s + r.legalBalls, 0);
  const ballsFaced = inn.battingRows
    .filter((r) => isBattingInnings(r.dismissalType))
    .reduce((s, r) => s + r.balls, 0);
  const battersIn = inn.battingRows.filter((r) => isBattingInnings(r.dismissalType)).length;

  return {
    battingRuns,
    extras,
    totalExtras,
    totalRuns: battingRuns + totalExtras,
    wickets,
    bowlerWickets,
    legalBalls,
    ballsFaced,
    battersIn,
  };
}

export interface InningsValidationContext {
  rules: ScoringRules;
  /** Player ids that belong to the batting side for this innings. */
  battingTeamPlayerIds: string[];
  /** Player ids that belong to the bowling side for this innings. */
  bowlingTeamPlayerIds: string[];
  field?: string;
}

/** Live validations required by Section 6. */
export function validateInnings(
  inn: InningsDraft,
  totals: InningsTotals,
  ctx: InningsValidationContext,
): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const { rules, field } = ctx;
  const f = (name: string) => (field ? `${field}.${name}` : name);

  if (inn.mode === "TOTALS_ONLY") {
    const t = inn.totalsOnly;
    if (!t || !nonNegativeInt(t.runs) || !nonNegativeInt(t.wickets) || !nonNegativeInt(t.legalBalls)) {
      errors.push(
        issue("TOTALS_ONLY_INNINGS_INVALID", "Totals-only innings needs non-negative runs, wickets and balls.", f("totalsOnly")),
      );
    } else if (t.wickets > rules.playersPerSide - 1) {
      errors.push(
        issue("TOO_MANY_WICKETS", `Wickets cannot exceed ${rules.playersPerSide - 1}.`, f("totalsOnly.wickets")),
      );
    }
    if (inn.battingRows.length || inn.bowlingRows.length) {
      errors.push(
        issue("TOTALS_ONLY_HAS_ROWS", "A totals-only innings cannot contain batting or bowling rows.", f("battingRows")),
      );
    }
    return { errors, warnings };
  }

  // --- non-negative integer inputs ---------------------------------------
  const numericChecks: Array<[string, number]> = [
    ["byes", inn.byes],
    ["legByes", inn.legByes],
    ["penaltyRuns", inn.penaltyRuns],
  ];
  for (const row of inn.battingRows) {
    numericChecks.push(
      [`battingRows[${row.battingPosition ?? 0}].runs`, row.runs],
      [`battingRows[${row.battingPosition ?? 0}].balls`, row.balls],
      [`battingRows[${row.battingPosition ?? 0}].fours`, row.fours],
      [`battingRows[${row.battingPosition ?? 0}].sixes`, row.sixes],
    );
  }
  for (const row of inn.bowlingRows) {
    numericChecks.push(
      [`bowlingRows[${row.playerId}].legalBalls`, row.legalBalls],
      [`bowlingRows[${row.playerId}].maidens`, row.maidens],
      [`bowlingRows[${row.playerId}].runsConceded`, row.runsConceded],
      [`bowlingRows[${row.playerId}].wickets`, row.wickets],
      [`bowlingRows[${row.playerId}].wides`, row.wides],
      [`bowlingRows[${row.playerId}].noBalls`, row.noBalls],
    );
  }
  for (const [name, value] of numericChecks) {
    if (!nonNegativeInt(value)) {
      errors.push(issue("NEGATIVE_VALUE", `${name} must be a non-negative whole number.`, f(name)));
    }
  }

  // --- duplicates ---------------------------------------------------------
  const batterIds = new Set<string>();
  const positions = new Set<number>();
  for (const row of inn.battingRows) {
    if (batterIds.has(row.playerId)) {
      errors.push(issue("DUPLICATE_BATTER", "A player appears more than once in the batting card.", f(`battingRows.${row.playerId}`)));
    }
    batterIds.add(row.playerId);
    if (positions.has(row.battingPosition)) {
      errors.push(issue("DUPLICATE_POSITION", `Batting position ${row.battingPosition} is used twice.`, f(`battingRows.${row.playerId}.battingPosition`)));
    }
    positions.add(row.battingPosition);
  }
  const bowlerIds = new Set<string>();
  for (const row of inn.bowlingRows) {
    if (bowlerIds.has(row.playerId)) {
      errors.push(issue("DUPLICATE_BOWLER", "A player appears more than once in the bowling analysis.", f(`bowlingRows.${row.playerId}`)));
    }
    bowlerIds.add(row.playerId);
  }

  // --- players must belong to the right side (Sections 6/7) ---------------
  for (const row of inn.battingRows) {
    if (!ctx.battingTeamPlayerIds.includes(row.playerId)) {
      errors.push(
        issue(
          "PLAYER_WRONG_TEAM",
          "A batter does not belong to the batting team.",
          f(`battingRows.${row.playerId}`),
        ),
      );
    }
  }
  for (const row of inn.bowlingRows) {
    if (!ctx.bowlingTeamPlayerIds.includes(row.playerId)) {
      errors.push(
        issue(
          "PLAYER_WRONG_TEAM",
          "A bowler does not belong to the bowling team.",
          f(`bowlingRows.${row.playerId}`),
        ),
      );
    }
  }

  // --- dismissal integrity ------------------------------------------------
  for (const row of inn.battingRows) {
    if (row.dismissalType === "DID_NOT_BAT") continue;
    if (isBowlerCredited(row.dismissalType) && !row.bowlerId) {
      errors.push(issue("MISSING_BOWLER", "A bowler-credited dismissal must record the bowler.", f(`battingRows.${row.playerId}.bowlerId`)));
    }
    if ((row.dismissalType === "CAUGHT" || row.dismissalType === "RUN_OUT" || row.dismissalType === "STUMPED") && !row.fielderId) {
      errors.push(issue("MISSING_FIELDER", `A ${row.dismissalType.toLowerCase()} dismissal must record the fielder.`, f(`battingRows.${row.playerId}.fielderId`)));
    }
    if (row.bowlerId && !ctx.bowlingTeamPlayerIds.includes(row.bowlerId)) {
      errors.push(issue("BOWLER_WRONG_TEAM", "The bowler credited does not belong to the bowling team.", f(`battingRows.${row.playerId}.bowlerId`)));
    }
    if (row.fielderId && !ctx.bowlingTeamPlayerIds.includes(row.fielderId)) {
      errors.push(issue("FIELDER_WRONG_TEAM", "The fielder credited does not belong to the bowling team.", f(`battingRows.${row.playerId}.fielderId`)));
    }
    if (row.secondFielderId && !ctx.bowlingTeamPlayerIds.includes(row.secondFielderId)) {
      errors.push(issue("FIELDER_WRONG_TEAM", "The assisting fielder does not belong to the bowling team.", f(`battingRows.${row.playerId}.secondFielderId`)));
    }
  }

  // --- wicket caps (Section 6) -------------------------------------------
  if (totals.wickets > rules.playersPerSide - 1) {
    errors.push(issue("TOO_MANY_WICKETS", `Wickets cannot exceed ${rules.playersPerSide - 1}.`, f("wickets")));
  }

  // --- bowler wickets must equal bowler-credited dismissals (Section 6) ---
  const nonBowlerDismissals = inn.battingRows.filter(
    (r) => isInningsWicket(r.dismissalType) && !isBowlerCredited(r.dismissalType),
  ).length;
  const bowlerCreditable = totals.wickets - nonBowlerDismissals;
  if (totals.bowlerWickets !== bowlerCreditable) {
    errors.push(
      issue(
        "BOWLER_WICKET_MISMATCH",
        `Bowler wickets (${totals.bowlerWickets}) must equal bowler-credited dismissals (${bowlerCreditable}).`,
        f("bowlingRows"),
      ),
    );
  }

  // --- bowler over limits (Section 6/8) -----------------------------------
  if (rules.maxOversPerBowler != null) {
    const maxBalls = rules.maxOversPerBowler * rules.ballsPerOver;
    for (const row of inn.bowlingRows) {
      if (row.legalBalls > maxBalls) {
        errors.push(
          issue(
            "BOWLER_OVER_LIMIT",
            `A bowler may not exceed ${rules.maxOversPerBowler} overs (${formatBalls(maxBalls, rules.ballsPerOver)}).`,
            f(`bowlingRows.${row.playerId}.legalBalls`),
          ),
        );
      }
    }
  }
  for (const row of inn.bowlingRows) {
    if (row.maidens * rules.ballsPerOver > row.legalBalls) {
      errors.push(
        issue(
          "MAIDEN_OVER_LIMIT",
          "Maiden overs cannot exceed the overs a bowler bowled.",
          f(`bowlingRows.${row.playerId}.maidens`),
        ),
      );
    }
    if (row.wickets > rules.playersPerSide - 1) {
      errors.push(issue("TOO_MANY_WICKETS", "A bowler cannot take more wickets than the side has players minus one.", f(`bowlingRows.${row.playerId}.wickets`)));
    }
  }

  // --- pinned total must match the parts (Section 6) ----------------------
  if (inn.totalRuns != null && inn.totalRuns !== totals.totalRuns) {
    errors.push(
      issue(
        "TOTAL_MISMATCH",
        `Innings total (${inn.totalRuns}) does not equal batting runs + extras (${totals.totalRuns}).`,
        f("totalRuns"),
      ),
    );
  }

  // --- warnings ------------------------------------------------------------
  if (inn.battingRows.length > 0 && totals.ballsFaced !== totals.legalBalls) {
    warnings.push(
      issue(
        "BALLS_FACE_MISMATCH",
        `Balls faced (${totals.ballsFaced}) differ from legal balls bowled (${totals.legalBalls}).`,
        f("ballsFaced"),
      ),
    );
  }
  if (inn.battingRows.length > 0 && totals.battersIn - totals.wickets < 0) {
    warnings.push(issue("WICKET_COUNT_ODD", "More wickets than batters dismissed.", f("wickets")));
  }

  return { errors, warnings };
}

function formatBalls(balls: number, ballsPerOver: number): string {
  return `${Math.floor(balls / ballsPerOver)}.${balls % ballsPerOver}`;
}

// ---------------------------------------------------------------------------
// Match-level draft validation
// ---------------------------------------------------------------------------

export interface TeamPlayerInput {
  playerId: string;
  isCaptain?: boolean;
  isWicketkeeper?: boolean;
  didNotBat?: boolean;
  isSubstitute?: boolean;
}

export interface ResultOverride {
  resultType: ResultType;
  winnerTeamId?: string | null;
  marginType?: MarginType | null;
  marginValue?: number | null;
  resultNote?: string | null;
  /** Manual overrides always require a reason (Section 6). */
  reason: string;
}

export interface MatchDraftInput {
  tournamentId: string;
  teamAId: string;
  teamBId: string;
  oversPerInnings: number;
  playersPerSide: number;
  tossWonByTeamId?: string | null;
  tossDecision?: TossDecision | null;
  teamAPlayers: TeamPlayerInput[];
  teamBPlayers: TeamPlayerInput[];
  innings: InningsDraft[];
  playerOfMatchId?: string | null;
  resultOverride?: ResultOverride | null;
  dataCompleteness: DataCompleteness;
}

export function validateMatchDraft(draft: MatchDraftInput, rules: ScoringRules): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  if (draft.teamAId === draft.teamBId) {
    errors.push(issue("SAME_TEAM", "A team cannot play itself.", "teamAId"));
  }
  if (draft.innings.length > 2) {
    errors.push(issue("TOO_MANY_INNINGS", "A limited-overs match has at most two innings.", "innings"));
  }
  if (draft.innings.length === 0) {
    errors.push(issue("NO_INNINGS", "At least one innings is required.", "innings"));
  }

  // A player cannot be on both sides (Section 6).
  const teamAIds = draft.teamAPlayers.map((p) => p.playerId);
  const teamBIds = draft.teamBPlayers.map((p) => p.playerId);
  const bothSides = teamAIds.filter((id) => teamBIds.includes(id));
  if (bothSides.length > 0) {
    errors.push(issue("PLAYER_ON_BOTH_SIDES", "A player appears in both playing XIs.", "teamAPlayers"));
  }
  if (draft.teamAPlayers.length > draft.playersPerSide) {
    errors.push(issue("XI_TOO_LARGE", `Playing XI cannot exceed ${draft.playersPerSide} players.`, "teamAPlayers"));
  }
  if (draft.teamBPlayers.length > draft.playersPerSide) {
    errors.push(issue("XI_TOO_LARGE", `Playing XI cannot exceed ${draft.playersPerSide} players.`, "teamBPlayers"));
  }

  // A team cannot bat twice in a limited-overs match (Section 6).
  if (draft.innings.length === 2) {
    const [i1, i2] = draft.innings;
    if (i1.battingTeamId === i2.battingTeamId) {
      errors.push(issue("TEAM_BATS_TWICE", "A team cannot bat twice in a limited-overs match.", "innings"));
    }
    if (i2.battingTeamId !== i1.bowlingTeamId) {
      errors.push(issue("INNINGS_ORDER", "The second innings must be batting by the side that bowled first.", "innings"));
    }
    const expectedTarget = computeInningsTotals(i1).totalRuns + 1;
    if (i2.targetRuns != null && i2.targetRuns !== expectedTarget) {
      errors.push(issue("TARGET_MISMATCH", `Target must be ${expectedTarget} (first innings total + 1).`, "innings"));
    }
  }

  if (draft.resultOverride && draft.resultOverride.reason.trim().length < 5) {
    errors.push(issue("OVERRIDE_REASON", "A manual result override requires a reason (at least 5 characters).", "resultOverride.reason"));
  }
  if (draft.resultOverride?.winnerTeamId && ![draft.teamAId, draft.teamBId].includes(draft.resultOverride.winnerTeamId)) {
    errors.push(issue("WINNER_NOT_IN_MATCH", "The winning team must be one of the two match teams.", "resultOverride.winnerTeamId"));
  }
  if (draft.playerOfMatchId) {
    const all = [...teamAIds, ...teamBIds];
    if (!all.includes(draft.playerOfMatchId)) {
      errors.push(issue("POM_NOT_IN_MATCH", "Player of the match must be one of the match participants.", "playerOfMatchId"));
    }
  }

  const sides = {
    [draft.teamAId]: teamAIds,
    [draft.teamBId]: teamBIds,
  } as Record<string, string[]>;

  draft.innings.forEach((inn, idx) => {
    if (inn.battingTeamId !== draft.teamAId && inn.battingTeamId !== draft.teamBId) {
      errors.push(issue("BATTING_TEAM_NOT_IN_MATCH", "The batting team is not part of this match.", `innings[${idx}].battingTeamId`));
      return;
    }
    const totals = computeInningsTotals(inn);
    const result = validateInnings(inn, totals, {
      rules,
      battingTeamPlayerIds: sides[inn.battingTeamId] ?? [],
      bowlingTeamPlayerIds: sides[inn.bowlingTeamId] ?? [],
      field: `innings[${idx}]`,
    });
    errors.push(...result.errors);
    warnings.push(...result.warnings);
  });

  return { errors, warnings };
}
