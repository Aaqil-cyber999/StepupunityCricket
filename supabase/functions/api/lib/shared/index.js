// src/enums.ts
import { z } from "zod";
var userRoles = ["ADMIN", "SUPER_ADMIN"];
var userRoleSchema = z.enum(userRoles);
var playingRoles = [
  "BATTER",
  "BOWLER",
  "ALL_ROUNDER",
  "WICKET_KEEPER"
];
var playingRoleSchema = z.enum(playingRoles);
var battingStyles = ["RIGHT_HAND", "LEFT_HAND"];
var battingStyleSchema = z.enum(battingStyles);
var bowlingStyles = [
  "NONE",
  "RIGHT_ARM_MEDIUM",
  "RIGHT_ARM_FAST",
  "RIGHT_ARM_OFF_BREAK",
  "RIGHT_ARM_LEG_BREAK",
  "LEFT_ARM_MEDIUM",
  "LEFT_ARM_FAST",
  "LEFT_ARM_ORTHODOX",
  "RIGHT_ARM",
  "LEFT_ARM"
];
var bowlingStyleSchema = z.enum(bowlingStyles);
var tournamentStatuses = [
  "DRAFT",
  "REGISTRATION_OPEN",
  "TEAMS_PENDING",
  "TEAMS_CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "POSTPONED",
  "CANCELLED"
];
var tournamentStatusSchema = z.enum(tournamentStatuses);
var tournamentStatusTransitions = {
  DRAFT: ["REGISTRATION_OPEN", "POSTPONED", "CANCELLED"],
  REGISTRATION_OPEN: ["DRAFT", "TEAMS_PENDING", "POSTPONED", "CANCELLED"],
  TEAMS_PENDING: ["REGISTRATION_OPEN", "TEAMS_CONFIRMED", "POSTPONED", "CANCELLED"],
  TEAMS_CONFIRMED: ["TEAMS_PENDING", "IN_PROGRESS", "POSTPONED", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "POSTPONED", "CANCELLED"],
  COMPLETED: [],
  POSTPONED: ["DRAFT", "REGISTRATION_OPEN", "TEAMS_PENDING", "TEAMS_CONFIRMED", "IN_PROGRESS", "CANCELLED"],
  CANCELLED: ["DRAFT"]
};
function canTransitionTournament(from, to) {
  return tournamentStatusTransitions[from].includes(to);
}
var registrationStatuses = ["REGISTERED", "WITHDRAWN"];
var registrationStatusSchema = z.enum(registrationStatuses);
var matchStages = [
  "LEAGUE",
  "ROUND_OF_16",
  "QUARTER",
  "SEMI",
  "FINAL",
  "OTHER"
];
var matchStageSchema = z.enum(matchStages);
var matchStatuses = [
  "SCHEDULED",
  "LIVE",
  "COMPLETED",
  "ABANDONED",
  "CANCELLED",
  "NO_RESULT"
];
var matchStatusSchema = z.enum(matchStatuses);
var resultTypes = [
  "WIN",
  "TIE",
  "NO_RESULT",
  "ABANDONED",
  "FORFEIT",
  "SUPER_OVER"
];
var resultTypeSchema = z.enum(resultTypes);
var marginTypes = ["RUNS", "WICKETS"];
var marginTypeSchema = z.enum(marginTypes);
var tossDecisions = ["BAT", "BOWL"];
var tossDecisionSchema = z.enum(tossDecisions);
var dataCompletenessValues = ["FULL", "TOTALS_ONLY", "PARTIAL"];
var dataCompletenessSchema = z.enum(dataCompletenessValues);
var dismissalTypes = [
  "NOT_OUT",
  "BOWLED",
  "CAUGHT",
  "LBW",
  "RUN_OUT",
  "STUMPED",
  "HIT_WICKET",
  "RETIRED_HURT",
  "RETIRED_OUT",
  "OBSTRUCTING",
  "TIMED_OUT",
  "DID_NOT_BAT"
];
var dismissalTypeSchema = z.enum(dismissalTypes);
var awardTypes = [
  "PLAYER_OF_MATCH",
  "PLAYER_OF_TOURNAMENT",
  "BEST_BATTER",
  "BEST_BOWLER",
  "BEST_FIELDER",
  "CUSTOM"
];
var awardTypeSchema = z.enum(awardTypes);
var teamBalancingModes = ["random", "balanced", "manual"];
var teamBalancingModeSchema = z.enum(teamBalancingModes);
var BOWLER_CREDITED_DISMISSALS = [
  "BOWLED",
  "CAUGHT",
  "LBW",
  "STUMPED",
  "HIT_WICKET"
];
function isBowlerCredited(dismissal) {
  return BOWLER_CREDITED_DISMISSALS.includes(dismissal);
}
function isInningsWicket(dismissal) {
  return dismissal !== "NOT_OUT" && dismissal !== "RETIRED_HURT" && dismissal !== "DID_NOT_BAT";
}
function isBattingInnings(dismissal) {
  return dismissal !== "DID_NOT_BAT";
}

// src/settings.ts
import { z as z2 } from "zod";
var systemSettingsSchema = z2.object({
  /** Runs penalised for a wide. */
  wideRuns: z2.number().int().min(0).max(10).default(1),
  /** Runs penalised for a no-ball. */
  noBallRuns: z2.number().int().min(0).max(10).default(1),
  /** Legal balls in one over. */
  ballsPerOver: z2.number().int().min(1).max(12).default(6),
  /** Max overs (in whole overs) a bowler may bowl per innings; null = unlimited. */
  maxOversPerBowler: z2.number().int().min(1).max(60).nullable().default(null),
  /** Default points used when creating a tournament. */
  pointsForWin: z2.number().int().min(0).max(10).default(2),
  pointsForTie: z2.number().int().min(0).max(10).default(1),
  pointsForNoResult: z2.number().int().min(0).max(10).default(0),
  /** Include net run rate in standings tie-breaking. */
  nrrEnabled: z2.boolean().default(true),
  /** Minimum innings before a batting/bowling average may rank on leaderboards. */
  minInningsForAverages: z2.number().int().min(1).max(100).default(3),
  /** Minimum legal balls before strike rate / economy may rank on leaderboards. */
  minBallsForRateRankings: z2.number().int().min(1).max(1e3).default(30),
  /** Do tied matches count as "played" in standings? */
  countTiedMatchesAsPlayed: z2.boolean().default(true),
  /** Do no-results (with at least one legal ball bowled) count as played? */
  countNoResultMatchesAsPlayed: z2.boolean().default(true),
  /** Are draft scores of LIVE matches visible to the public? */
  showLiveScoresPublicly: z2.boolean().default(true),
  /** Default team-balancing mode offered by the team builder. */
  teamBalancingMode: z2.enum(teamBalancingModes).default("balanced"),
  /** Default max squad size when creating a tournament. */
  defaultMaxSquadSize: z2.number().int().min(2).max(30).default(15),
  /** Default overs per innings when creating a tournament. */
  defaultOversPerInnings: z2.number().int().min(1).max(90).default(20),
  /** Default players per side when creating a tournament. */
  defaultPlayersPerSide: z2.number().int().min(2).max(15).default(11)
});
var DEFAULT_SETTINGS = systemSettingsSchema.parse({});
function scoringRulesFrom(settings, tournament) {
  return {
    ballsPerOver: settings.ballsPerOver,
    wideRuns: settings.wideRuns,
    noBallRuns: settings.noBallRuns,
    maxOversPerBowler: settings.maxOversPerBowler,
    playersPerSide: tournament.playersPerSide,
    oversPerInnings: tournament.oversPerInnings
  };
}

// src/overs.ts
function formatOvers(balls, ballsPerOver = 6) {
  if (!Number.isFinite(balls) || balls < 0) return "-";
  const over = Math.floor(balls / ballsPerOver);
  const rem = balls % ballsPerOver;
  return `${over}.${rem}`;
}
function decimalOvers(balls, ballsPerOver = 6) {
  if (!Number.isFinite(balls) || balls < 0 || ballsPerOver <= 0) return 0;
  return balls / ballsPerOver;
}
function parseOvers(input, ballsPerOver = 6) {
  if (typeof input === "number") {
    if (!Number.isFinite(input) || input < 0) return NaN;
    return Math.round(input * ballsPerOver);
  }
  const trimmed = input.trim();
  if (trimmed === "") return NaN;
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return NaN;
  const [whole, frac = ""] = trimmed.split(".");
  if (frac.length > 1) return NaN;
  const fracValue = frac === "" ? 0 : Number(frac);
  if (fracValue >= ballsPerOver) return NaN;
  return Number(whole) * ballsPerOver + fracValue;
}
function round1(value) {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}
function formatMetric(value) {
  if (value === null || value === void 0 || !Number.isFinite(value)) return "-";
  return round1(value).toFixed(1);
}

// src/scoring.ts
function issue(code, message, field) {
  return { code, message, field };
}
var nonNegativeInt = (n) => Number.isInteger(n) && n >= 0;
function computeInningsTotals(inn) {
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
      battersIn: 0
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
    penaltyRuns: inn.penaltyRuns
  };
  const totalExtras = wides + noBalls + inn.byes + inn.legByes + inn.penaltyRuns;
  const wickets = inn.battingRows.filter((r) => isInningsWicket(r.dismissalType)).length;
  const bowlerWickets = inn.battingRows.filter((r) => isBowlerCredited(r.dismissalType)).length;
  const legalBalls = inn.bowlingRows.reduce((s, r) => s + r.legalBalls, 0);
  const ballsFaced = inn.battingRows.filter((r) => isBattingInnings(r.dismissalType)).reduce((s, r) => s + r.balls, 0);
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
    battersIn
  };
}
function validateInnings(inn, totals, ctx) {
  const errors = [];
  const warnings = [];
  const { rules, field } = ctx;
  const f = (name) => field ? `${field}.${name}` : name;
  if (inn.mode === "TOTALS_ONLY") {
    const t = inn.totalsOnly;
    if (!t || !nonNegativeInt(t.runs) || !nonNegativeInt(t.wickets) || !nonNegativeInt(t.legalBalls)) {
      errors.push(
        issue("TOTALS_ONLY_INNINGS_INVALID", "Totals-only innings needs non-negative runs, wickets and balls.", f("totalsOnly"))
      );
    } else if (t.wickets > rules.playersPerSide - 1) {
      errors.push(
        issue("TOO_MANY_WICKETS", `Wickets cannot exceed ${rules.playersPerSide - 1}.`, f("totalsOnly.wickets"))
      );
    }
    if (inn.battingRows.length || inn.bowlingRows.length) {
      errors.push(
        issue("TOTALS_ONLY_HAS_ROWS", "A totals-only innings cannot contain batting or bowling rows.", f("battingRows"))
      );
    }
    return { errors, warnings };
  }
  const numericChecks = [
    ["byes", inn.byes],
    ["legByes", inn.legByes],
    ["penaltyRuns", inn.penaltyRuns]
  ];
  for (const row of inn.battingRows) {
    numericChecks.push(
      [`battingRows[${row.battingPosition ?? 0}].runs`, row.runs],
      [`battingRows[${row.battingPosition ?? 0}].balls`, row.balls],
      [`battingRows[${row.battingPosition ?? 0}].fours`, row.fours],
      [`battingRows[${row.battingPosition ?? 0}].sixes`, row.sixes]
    );
  }
  for (const row of inn.bowlingRows) {
    numericChecks.push(
      [`bowlingRows[${row.playerId}].legalBalls`, row.legalBalls],
      [`bowlingRows[${row.playerId}].maidens`, row.maidens],
      [`bowlingRows[${row.playerId}].runsConceded`, row.runsConceded],
      [`bowlingRows[${row.playerId}].wickets`, row.wickets],
      [`bowlingRows[${row.playerId}].wides`, row.wides],
      [`bowlingRows[${row.playerId}].noBalls`, row.noBalls]
    );
  }
  for (const [name, value] of numericChecks) {
    if (!nonNegativeInt(value)) {
      errors.push(issue("NEGATIVE_VALUE", `${name} must be a non-negative whole number.`, f(name)));
    }
  }
  const batterIds = /* @__PURE__ */ new Set();
  const positions = /* @__PURE__ */ new Set();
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
  const bowlerIds = /* @__PURE__ */ new Set();
  for (const row of inn.bowlingRows) {
    if (bowlerIds.has(row.playerId)) {
      errors.push(issue("DUPLICATE_BOWLER", "A player appears more than once in the bowling analysis.", f(`bowlingRows.${row.playerId}`)));
    }
    bowlerIds.add(row.playerId);
  }
  for (const row of inn.battingRows) {
    if (!ctx.battingTeamPlayerIds.includes(row.playerId)) {
      errors.push(
        issue(
          "PLAYER_WRONG_TEAM",
          "A batter does not belong to the batting team.",
          f(`battingRows.${row.playerId}`)
        )
      );
    }
  }
  for (const row of inn.bowlingRows) {
    if (!ctx.bowlingTeamPlayerIds.includes(row.playerId)) {
      errors.push(
        issue(
          "PLAYER_WRONG_TEAM",
          "A bowler does not belong to the bowling team.",
          f(`bowlingRows.${row.playerId}`)
        )
      );
    }
  }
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
  if (totals.wickets > rules.playersPerSide - 1) {
    errors.push(issue("TOO_MANY_WICKETS", `Wickets cannot exceed ${rules.playersPerSide - 1}.`, f("wickets")));
  }
  const nonBowlerDismissals = inn.battingRows.filter(
    (r) => isInningsWicket(r.dismissalType) && !isBowlerCredited(r.dismissalType)
  ).length;
  const bowlerCreditable = totals.wickets - nonBowlerDismissals;
  if (totals.bowlerWickets !== bowlerCreditable) {
    errors.push(
      issue(
        "BOWLER_WICKET_MISMATCH",
        `Bowler wickets (${totals.bowlerWickets}) must equal bowler-credited dismissals (${bowlerCreditable}).`,
        f("bowlingRows")
      )
    );
  }
  if (rules.maxOversPerBowler != null) {
    const maxBalls = rules.maxOversPerBowler * rules.ballsPerOver;
    for (const row of inn.bowlingRows) {
      if (row.legalBalls > maxBalls) {
        errors.push(
          issue(
            "BOWLER_OVER_LIMIT",
            `A bowler may not exceed ${rules.maxOversPerBowler} overs (${formatBalls(maxBalls, rules.ballsPerOver)}).`,
            f(`bowlingRows.${row.playerId}.legalBalls`)
          )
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
          f(`bowlingRows.${row.playerId}.maidens`)
        )
      );
    }
    if (row.wickets > rules.playersPerSide - 1) {
      errors.push(issue("TOO_MANY_WICKETS", "A bowler cannot take more wickets than the side has players minus one.", f(`bowlingRows.${row.playerId}.wickets`)));
    }
  }
  if (inn.totalRuns != null && inn.totalRuns !== totals.totalRuns) {
    errors.push(
      issue(
        "TOTAL_MISMATCH",
        `Innings total (${inn.totalRuns}) does not equal batting runs + extras (${totals.totalRuns}).`,
        f("totalRuns")
      )
    );
  }
  if (inn.battingRows.length > 0 && totals.ballsFaced !== totals.legalBalls) {
    warnings.push(
      issue(
        "BALLS_FACE_MISMATCH",
        `Balls faced (${totals.ballsFaced}) differ from legal balls bowled (${totals.legalBalls}).`,
        f("ballsFaced")
      )
    );
  }
  if (inn.battingRows.length > 0 && totals.battersIn - totals.wickets < 0) {
    warnings.push(issue("WICKET_COUNT_ODD", "More wickets than batters dismissed.", f("wickets")));
  }
  return { errors, warnings };
}
function formatBalls(balls, ballsPerOver) {
  return `${Math.floor(balls / ballsPerOver)}.${balls % ballsPerOver}`;
}
function validateMatchDraft(draft, rules) {
  const errors = [];
  const warnings = [];
  if (draft.teamAId === draft.teamBId) {
    errors.push(issue("SAME_TEAM", "A team cannot play itself.", "teamAId"));
  }
  if (draft.innings.length > 2) {
    errors.push(issue("TOO_MANY_INNINGS", "A limited-overs match has at most two innings.", "innings"));
  }
  if (draft.innings.length === 0) {
    errors.push(issue("NO_INNINGS", "At least one innings is required.", "innings"));
  }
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
    [draft.teamBId]: teamBIds
  };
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
      field: `innings[${idx}]`
    });
    errors.push(...result.errors);
    warnings.push(...result.warnings);
  });
  return { errors, warnings };
}

// src/result.ts
function nameOf(ctx, teamId) {
  return ctx.teamNames?.[teamId] ?? "The team";
}
function isInningsComplete(runs, wickets, legalBalls, firstInningsRuns, ctx) {
  const quota = ctx.oversPerInnings * ctx.ballsPerOver;
  const allOut = wickets >= ctx.playersPerSide - 1;
  const targetReached = runs > firstInningsRuns;
  const quotaReached = legalBalls >= quota;
  return { complete: allOut || quotaReached || targetReached, allOut };
}
function deriveResult(innings1, innings2, ctx) {
  const t1 = "totals" in innings1 ? innings1.totals : computeInningsTotals(innings1);
  const bat1 = innings1.battingTeamId;
  const bowl1 = innings1.bowlingTeamId;
  if (!innings2) return null;
  const t2 = "totals" in innings2 ? innings2.totals : computeInningsTotals(innings2);
  const bat2 = innings2.battingTeamId;
  const _bowl2 = innings2.bowlingTeamId;
  if (bat2 !== bowl1) return null;
  const chase = isInningsComplete(t2.totalRuns, t2.wickets, t2.legalBalls, t1.totalRuns, ctx);
  const wicketsLeft = ctx.playersPerSide - 1 - t2.wickets;
  if (t2.totalRuns > t1.totalRuns) {
    return {
      resultType: "WIN",
      winnerTeamId: bat2,
      marginType: "WICKETS",
      marginValue: Math.max(0, wicketsLeft),
      resultNote: `${nameOf(ctx, bat2)} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}`
    };
  }
  if (t2.totalRuns === t1.totalRuns) {
    if (chase.complete) {
      return {
        resultType: "TIE",
        winnerTeamId: null,
        marginType: null,
        marginValue: null,
        resultNote: "Match tied"
      };
    }
    return null;
  }
  if (chase.complete) {
    const margin = t1.totalRuns - t2.totalRuns;
    return {
      resultType: "WIN",
      winnerTeamId: bat1,
      marginType: "RUNS",
      marginValue: margin,
      resultNote: `${nameOf(ctx, bat1)} won by ${margin} run${margin === 1 ? "" : "s"}`
    };
  }
  return null;
}
function resolveResult(derived, override) {
  if (override) {
    return {
      resultType: override.resultType,
      winnerTeamId: override.winnerTeamId ?? null,
      marginType: override.marginType ?? null,
      marginValue: override.marginValue ?? null,
      resultNote: override.resultNote ?? null
    };
  }
  if (!derived) return null;
  return {
    resultType: derived.resultType,
    winnerTeamId: derived.winnerTeamId,
    marginType: derived.marginType,
    marginValue: derived.marginValue,
    resultNote: derived.resultNote
  };
}

// src/standings.ts
function isFinished(status) {
  return status === "COMPLETED" || status === "NO_RESULT";
}
function decide(m, cfg) {
  if (m.status === "ABANDONED" || m.status === "CANCELLED" || m.status === "SCHEDULED") {
    return null;
  }
  const anyPlay = m.innings.some((i) => i.legalBalls > 0);
  if (m.status === "LIVE") {
    if (!anyPlay) return null;
    return {
      countedAsPlayed: true,
      pointsA: 0,
      pointsB: 0,
      winnerTeamId: null,
      isTie: false,
      isNoResult: false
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
        isNoResult: false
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
        isNoResult: false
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
        isNoResult: true
      };
    }
    case "ABANDONED":
      return null;
    default: {
      if (m.status === "COMPLETED" && m.winnerTeamId) {
        const pointsFor = cfg.pointsForWin;
        return {
          countedAsPlayed: true,
          pointsA: m.winnerTeamId === m.teamAId ? pointsFor : 0,
          pointsB: m.winnerTeamId === m.teamBId ? pointsFor : 0,
          winnerTeamId: m.winnerTeamId,
          isTie: false,
          isNoResult: false
        };
      }
      return null;
    }
  }
}
function effectiveBalls(i, cfg) {
  const quota = cfg.oversPerInnings * cfg.ballsPerOver;
  const allOut = i.wickets >= cfg.playersPerSide - 1;
  if (i.ballsUnknown) return quota;
  if (allOut) return quota;
  return i.legalBalls;
}
function emptyRow(teamId) {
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
    nrr: null
  };
}
function accumulate(row, m, d, cfg) {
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
function computeNrr(row, cfg) {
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
function computeStandings(matches, teamIds, cfg, teamNames = {}) {
  const rows = /* @__PURE__ */ new Map();
  for (const id of teamIds) rows.set(id, emptyRow(id));
  const decided = matches.map((m) => ({ m, d: decide(m, cfg) })).filter((x) => x.d !== null);
  for (const { m, d } of decided) {
    for (const teamId of [m.teamAId, m.teamBId]) {
      const row = rows.get(teamId);
      if (row) accumulate(row, m, d, cfg);
    }
  }
  const table = [...rows.values()];
  for (const row of table) row.nrr = computeNrr(row, cfg);
  const nrrValue = (r) => r.nrr ?? 0;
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
function headToHead(a, b, decided, _cfg) {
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

// src/playoffs.ts
import { z as z3 } from "zod";
var knockoutTeamOptions = [0, 2, 4, 8, 16];
var knockoutTeamCountSchema = z3.union([
  z3.literal(0),
  z3.literal(2),
  z3.literal(4),
  z3.literal(8),
  z3.literal(16)
]);
var knockoutStageSequences = {
  2: ["FINAL"],
  4: ["SEMI", "FINAL"],
  8: ["QUARTER", "SEMI", "FINAL"],
  16: ["ROUND_OF_16", "QUARTER", "SEMI", "FINAL"]
};
function knockoutStages(size) {
  if (!knockoutTeamOptions.includes(size) || size === 0) return [];
  return [...knockoutStageSequences[size]];
}
function knockoutSeedOrder(size) {
  if (size < 2 || (size & size - 1) !== 0) return [];
  let order = [1, 2];
  while (order.length < size) {
    const nextSize = order.length * 2;
    const next = [];
    for (const seed of order) {
      next.push(seed, nextSize + 1 - seed);
    }
    order = next;
  }
  return order;
}
function compareQualifiers(a, b) {
  if (a.position !== b.position) return a.position - b.position;
  if (a.points !== b.points) return b.points - a.points;
  if (a.wins !== b.wins) return b.wins - a.wins;
  const nrrA = a.nrr ?? 0;
  const nrrB = b.nrr ?? 0;
  if (nrrA !== nrrB) return nrrB - nrrA;
  const byName = a.teamName.localeCompare(b.teamName);
  if (byName !== 0) return byName;
  return a.groupName.localeCompare(b.groupName);
}
function selectQualifiers(groups, size) {
  if (size <= 0) return [];
  const pool = [];
  for (const group of groups) {
    group.teams.forEach((team, index) => {
      pool.push({
        ...team,
        groupId: group.groupId,
        groupName: group.groupName,
        position: index + 1
      });
    });
  }
  pool.sort(compareQualifiers);
  return pool.slice(0, size);
}
function buildFirstRound(qualifiers, size) {
  const order = knockoutSeedOrder(size);
  if (order.length === 0 || qualifiers.length < size) return [];
  const pairs = [];
  for (let index = 0; index < order.length; index += 2) {
    const teamA = qualifiers[order[index] - 1];
    const teamB = qualifiers[order[index + 1] - 1];
    if (!teamA || !teamB) return [];
    pairs.push({
      slot: index / 2,
      teamAId: teamA.teamId,
      teamBId: teamB.teamId,
      teamA,
      teamB
    });
  }
  avoidSameGroup(pairs);
  return pairs;
}
function avoidSameGroup(pairs) {
  for (let index = 0; index < pairs.length; index += 1) {
    const pair = pairs[index];
    if (pair.teamA.groupId !== pair.teamB.groupId) continue;
    let fixed = false;
    for (let other = 0; other < pairs.length && !fixed; other += 1) {
      if (other === index) continue;
      const candidatePair = pairs[other];
      for (const side of ["teamA", "teamB"]) {
        const current = pair[side];
        const candidate = candidatePair[side];
        if (candidate.groupId === current.groupId) continue;
        const nextPair = side === "teamA" ? { ...pair, teamA: candidate, teamAId: candidate.teamId } : { ...pair, teamB: candidate, teamBId: candidate.teamId };
        const nextCandidate = side === "teamA" ? { ...candidatePair, teamA: current, teamAId: current.teamId } : { ...candidatePair, teamB: current, teamBId: current.teamId };
        if (nextPair.teamA.groupId !== nextPair.teamB.groupId && nextCandidate.teamA.groupId !== nextCandidate.teamB.groupId) {
          pairs[index] = nextPair;
          pairs[other] = nextCandidate;
          fixed = true;
          break;
        }
      }
    }
  }
}
function pairKnockoutWinners(previous) {
  const ordered = previous.filter(
    (match) => typeof match.bracketSlot === "number"
  ).sort((a, b) => a.bracketSlot - b.bracketSlot);
  if (ordered.length < 2 || ordered.length % 2 !== 0) return [];
  const pairs = [];
  for (let index = 0; index < ordered.length; index += 2) {
    const first = ordered[index];
    const second = ordered[index + 1];
    if (!first.winnerTeamId || !second.winnerTeamId) return [];
    pairs.push({
      slot: index / 2,
      teamAId: first.winnerTeamId,
      teamBId: second.winnerTeamId
    });
  }
  return pairs;
}

// src/csv.ts
function escapeCell(value) {
  if (value === null || value === void 0) return "";
  const s = typeof value === "boolean" ? value ? "true" : "false" : String(value);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
function toCsv(headers, rows) {
  const lines = [headers.map(escapeCell).join(",")];
  for (const row of rows) lines.push(row.map(escapeCell).join(","));
  return `${lines.join("\r\n")}\r
`;
}
function parseCsv(text) {
  const src = text.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;
  let i = 0;
  const pushCell = () => {
    row.push(cell);
    cell = "";
  };
  const pushRow = () => {
    pushCell();
    if (row.length > 1 || row[0] !== "") rows.push(row);
    row = [];
  };
  while (i < src.length) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      cell += ch;
      i += 1;
      continue;
    }
    if (ch === '"' && cell === "") {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (ch === ",") {
      pushCell();
      i += 1;
      continue;
    }
    if (ch === "\r" && src[i + 1] === "\n") {
      pushRow();
      i += 2;
      continue;
    }
    if (ch === "\n") {
      pushRow();
      i += 1;
      continue;
    }
    if (ch === "\r") {
      pushRow();
      i += 1;
      continue;
    }
    cell += ch;
    i += 1;
  }
  if (cell !== "" || row.length > 0) pushRow();
  const headers = rows.shift() ?? [];
  return { headers, rows };
}
function csvToObjects(parsed) {
  return parsed.rows.map((r) => {
    const obj = {};
    parsed.headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? "";
    });
    return obj;
  });
}

// src/stats/batting.ts
var EMPTY_BATTING_AGG = {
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
  highScoreNotOut: false
};
function foldBatting(facts) {
  const agg = { ...EMPTY_BATTING_AGG };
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
      const wasNotOut = f.dismissalType === "NOT_OUT" || f.dismissalType === "RETIRED_HURT";
      if (wasNotOut) bestNotOut = true;
    }
  }
  agg.highScore = bestScore < 0 ? 0 : bestScore;
  agg.highScoreNotOut = bestNotOut;
  return agg;
}
function battingAverage(runs, dismissals) {
  if (dismissals <= 0) return null;
  return runs / dismissals;
}
function battingStrikeRate(runs, balls) {
  if (balls <= 0) return null;
  return runs / balls * 100;
}
function formatHighScore(agg) {
  if (agg.highScore === 0 && (agg.inningsBatted ?? 0) === 0) return "-";
  return agg.highScoreNotOut ? `${agg.highScore}*` : `${agg.highScore}`;
}

// src/stats/bowling.ts
var EMPTY_BOWLING_AGG = {
  inningsBowled: 0,
  balls: 0,
  maidens: 0,
  runsConceded: 0,
  wickets: 0,
  best: null
};
function compareFigures(a, b) {
  if (a.wickets !== b.wickets) return b.wickets - a.wickets;
  return a.runsConceded - b.runsConceded;
}
function foldBowling(facts) {
  const agg = { ...EMPTY_BOWLING_AGG };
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
function bowlingAverage(runsConceded, wickets) {
  if (wickets <= 0) return null;
  return runsConceded / wickets;
}
function economyRate(runsConceded, balls, ballsPerOver = 6) {
  if (balls <= 0) return null;
  return runsConceded / decimalOvers(balls, ballsPerOver);
}
function bowlingStrikeRate(balls, wickets) {
  if (wickets <= 0) return null;
  return balls / wickets;
}
function formatFigures(figures, bowled) {
  if (!figures) return bowled ? "0/0" : "-";
  return `${figures.wickets}/${figures.runsConceded}`;
}
function formatBowlingOvers(balls, ballsPerOver = 6) {
  if (balls <= 0) return "0.0";
  return formatOvers(balls, ballsPerOver);
}

// src/stats/fielding.ts
var EMPTY_FIELDING_AGG = {
  catches: 0,
  stumpings: 0,
  runOutsDirect: 0,
  runOutsAssisted: 0
};
function runOutsTotal(agg) {
  return agg.runOutsDirect + agg.runOutsAssisted;
}
function foldFielding(playerId, facts) {
  const agg = { ...EMPTY_FIELDING_AGG };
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

// src/stats/career.ts
var EMPTY_CAREER_STATS = {
  matchesPlayed: 0,
  wins: 0,
  playerOfMatchCount: 0,
  batting: { ...EMPTY_BATTING_AGG },
  bowling: { ...EMPTY_BOWLING_AGG },
  fielding: { ...EMPTY_FIELDING_AGG }
};
function countsAsPlayed(m, settings) {
  if (m.status === "ABANDONED" || m.status === "CANCELLED") return false;
  if (m.status === "SCHEDULED") return false;
  if (m.status === "LIVE") return true;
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
function countsForEntries(m) {
  return (m.status === "COMPLETED" || m.status === "LIVE") && m.dataCompleteness !== "TOTALS_ONLY";
}
function computeCareer(input, settings) {
  const seen = /* @__PURE__ */ new Set();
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
    fielding: foldFielding(input.playerId, dismissalFacts)
  };
}

// src/stats/leaderboard.ts
var leaderboardMetrics = [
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
  "MOST_HUNDREDS"
];
var ASCENDING = /* @__PURE__ */ new Set([
  "BEST_BOWLING_AVERAGE",
  "BEST_ECONOMY"
]);
function metricValue(stats, metric, ballsPerOver) {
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
function isQualified(stats, metric, settings) {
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
function qualificationNote(metric, settings) {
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
function buildLeaderboard(careers, metric, settings) {
  const ascending = ASCENDING.has(metric);
  const eligible = [];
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
    note: qualificationNote(metric, settings)
  };
}

// src/schemas/common.ts
import { z as z4 } from "zod";
var paginationQuerySchema = z4.object({
  page: z4.coerce.number().int().min(1).default(1),
  pageSize: z4.coerce.number().int().min(1).max(100).default(20)
});
var orderSchema = z4.enum(["asc", "desc"]).default("desc");
var slugSchema = z4.string().min(1).max(140).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Must be a URL slug (a-z, 0-9, hyphens).");
function slugify(input) {
  return input.toLowerCase().normalize("NFKD").replace(/[^\x00-\x7F]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120) || "item";
}
var reasonSchema = z4.string().trim().min(5, "A reason of at least 5 characters is required.").max(1e3);

// src/schemas/auth.ts
import { z as z5 } from "zod";
var loginInputSchema = z5.object({
  email: z5.string().trim().toLowerCase().email().max(200),
  password: z5.string().min(1).max(200)
});
var changePasswordInputSchema = z5.object({
  currentPassword: z5.string().min(1).max(200),
  newPassword: z5.string().min(10, "New password must be at least 10 characters.").max(128).regex(/[A-Za-z]/, "Must contain a letter").regex(/[0-9]/, "Must contain a digit")
});
var createUserInputSchema = z5.object({
  email: z5.string().trim().toLowerCase().email().max(200),
  name: z5.string().trim().min(1).max(120),
  password: z5.string().min(10).max(128),
  role: userRoleSchema.default("ADMIN"),
  mustChangePassword: z5.boolean().default(true)
});
var updateUserInputSchema = z5.object({
  name: z5.string().trim().min(1).max(120).optional(),
  role: userRoleSchema.optional(),
  isActive: z5.boolean().optional()
});
var adminResetPasswordInputSchema = z5.object({
  password: z5.string().min(10).max(128),
  mustChangePassword: z5.boolean().default(true)
});

// src/schemas/player.ts
import { z as z6 } from "zod";
var photoUrlSchema = z6.string().trim().max(500, "Photo URL must be 500 characters or fewer.").refine(
  (value) => value === "" || value.startsWith("/uploads/") || /^https:\/\/[^\s]+$/i.test(value),
  { message: "Photo must be an uploaded photo or a secure https URL." }
);
var createPlayerInputSchema = z6.object({
  firstName: z6.string().trim().min(1).max(60),
  lastName: z6.string().trim().min(1).max(60),
  displayName: z6.string().trim().min(1).max(80).optional(),
  playingRole: playingRoleSchema,
  battingStyle: battingStyleSchema,
  bowlingStyle: bowlingStyleSchema.default("NONE"),
  bio: z6.string().trim().max(2e3).optional(),
  dateOfBirth: z6.coerce.date().optional(),
  photoUrl: photoUrlSchema.optional().nullable()
});
var updatePlayerInputSchema = createPlayerInputSchema.partial().extend({
  isActive: z6.boolean().optional()
});
var mergePlayersInputSchema = z6.object({
  winnerId: z6.string().min(1),
  loserId: z6.string().min(1),
  reason: z6.string().trim().min(5).max(1e3)
}).refine((v) => v.winnerId !== v.loserId, {
  message: "Winner and loser must be different players.",
  path: ["loserId"]
});
var playerQuerySchema = z6.object({
  q: z6.string().trim().max(120).optional(),
  role: playingRoleSchema.optional(),
  active: z6.enum(["true", "false"]).optional(),
  sort: z6.enum(["name", "runs", "wickets", "catches", "newest"]).default("name"),
  order: z6.enum(["asc", "desc"]).optional(),
  page: z6.coerce.number().int().min(1).default(1),
  pageSize: z6.coerce.number().int().min(1).max(100).default(20)
});
var duplicateSearchSchema = z6.object({
  name: z6.string().trim().min(2).max(140)
});
var playerRegistrationInputSchema = z6.object({
  fullName: z6.string().trim().min(2, "Full name must be at least 2 characters").max(100),
  contactNumber: z6.string().trim().min(7, "Contact number must be at least 7 digits").max(20),
  playingRole: playingRoleSchema,
  photoUrl: photoUrlSchema.optional().nullable(),
  bio: z6.string().trim().max(2e3).optional().nullable()
});
var registrationActionSchema = z6.object({
  reason: z6.string().trim().max(500).optional()
});

// src/schemas/tournament.ts
import { z as z7 } from "zod";
var createTournamentInputSchema = z7.object({
  name: z7.string().trim().min(1).max(120),
  status: tournamentStatusSchema.default("DRAFT"),
  startDate: z7.coerce.date(),
  endDate: z7.coerce.date().optional().nullable(),
  venue: z7.string().trim().min(1).max(160),
  oversPerInnings: z7.number().int().min(1).max(90).default(DEFAULT_SETTINGS.defaultOversPerInnings),
  playersPerSide: z7.number().int().min(2).max(15).default(DEFAULT_SETTINGS.defaultPlayersPerSide),
  maxSquadSize: z7.number().int().min(2).max(30).default(DEFAULT_SETTINGS.defaultMaxSquadSize),
  maxTeams: z7.number().int().min(2).max(64).optional().nullable(),
  pointsForWin: z7.number().int().min(0).max(10).default(DEFAULT_SETTINGS.pointsForWin),
  pointsForTie: z7.number().int().min(0).max(10).default(DEFAULT_SETTINGS.pointsForTie),
  pointsForNoResult: z7.number().int().min(0).max(10).default(DEFAULT_SETTINGS.pointsForNoResult),
  knockoutTeams: knockoutTeamCountSchema.default(0),
  notes: z7.string().trim().max(4e3).optional()
});
var updateTournamentInputSchema = createTournamentInputSchema.partial();
var tournamentStatusChangeSchema = z7.object({
  status: tournamentStatusSchema,
  reason: reasonSchema.optional()
});
var tournamentQuerySchema = z7.object({
  status: tournamentStatusSchema.optional(),
  year: z7.coerce.number().int().min(1900).max(2200).optional(),
  upcoming: z7.enum(["true", "false"]).optional(),
  page: z7.coerce.number().int().min(1).default(1),
  pageSize: z7.coerce.number().int().min(1).max(100).default(12)
});
var registerPlayerSchema = z7.object({
  playerId: z7.string().min(1),
  skillRating: z7.number().int().min(1).max(5).optional()
});
var registrationStatusInputSchema = z7.object({
  status: registrationStatusSchema,
  reason: reasonSchema.optional()
});
var teamPreviewSchema = z7.object({
  name: z7.string().trim().min(1).max(60),
  colorHex: z7.string().regex(/^#[0-9a-fA-F]{6}$/, "Colour must be a #rrggbb hex value."),
  captainPlayerId: z7.string().min(1).nullable().optional(),
  viceCaptainPlayerId: z7.string().min(1).nullable().optional(),
  playerIds: z7.array(z7.string().min(1)).min(1)
});
var generateTeamsInputSchema = z7.object({
  mode: z7.enum(teamBalancingModes),
  teamCount: z7.number().int().min(2).max(16),
  /** Visible seed for random mode so the shuffle is reproducible. */
  seed: z7.string().trim().min(1).max(64).optional(),
  /** Optional custom names/colours; otherwise generated (Team 1, Team 2...). */
  teams: z7.array(teamPreviewSchema).optional()
});
var confirmTeamsInputSchema = z7.object({
  teams: z7.array(teamPreviewSchema).min(2)
});
var squadChangeInputSchema = z7.object({
  playerId: z7.string().min(1),
  reason: reasonSchema
});
var assignCaptainInputSchema = z7.object({
  captainPlayerId: z7.string().min(1).nullable(),
  viceCaptainPlayerId: z7.string().min(1).nullable().optional(),
  reason: reasonSchema.optional()
});
var createMatchInputSchema = z7.object({
  stage: matchStageSchema.default("LEAGUE"),
  teamAId: z7.string().min(1),
  teamBId: z7.string().min(1),
  scheduledAt: z7.coerce.date(),
  venue: z7.string().trim().max(160).optional(),
  round: z7.number().int().min(1).max(100).optional()
});
var generateFixturesInputSchema = z7.object({
  roundRobin: z7.boolean().default(true),
  /** Ordered team ids for an optional single knockout round. */
  knockoutTeamIds: z7.array(z7.string().min(1)).max(8).optional(),
  stage: z7.enum(["QUARTER", "SEMI", "FINAL", "OTHER"]).default("SEMI"),
  startDate: z7.coerce.date(),
  daysBetweenRounds: z7.number().int().min(0).max(30).default(3),
  venue: z7.string().trim().max(160).optional()
}).refine((v) => v.roundRobin || v.knockoutTeamIds && v.knockoutTeamIds.length >= 2, {
  message: "Pick round-robin, a knockout bracket with at least 2 teams, or both."
});
var matchStatusInputSchema = z7.object({
  status: z7.enum(["SCHEDULED", "LIVE", "COMPLETED", "ABANDONED", "CANCELLED", "NO_RESULT"]),
  reason: reasonSchema.optional(),
  scheduledAt: z7.coerce.date().optional(),
  resultType: z7.enum(["WIN", "TIE", "NO_RESULT", "ABANDONED", "FORFEIT", "SUPER_OVER"]).optional(),
  winnerTeamId: z7.string().min(1).nullable().optional(),
  marginType: z7.enum(["RUNS", "WICKETS"]).nullable().optional(),
  marginValue: z7.number().int().min(0).nullable().optional(),
  resultNote: z7.string().trim().max(500).nullable().optional()
});

// src/schemas/match.ts
import { z as z8 } from "zod";
var battingRowSchema = z8.object({
  playerId: z8.string().min(1),
  battingPosition: z8.number().int().min(1).max(24),
  runs: z8.number().int().min(0).max(500),
  balls: z8.number().int().min(0).max(500),
  fours: z8.number().int().min(0).max(100),
  sixes: z8.number().int().min(0).max(100),
  dismissalType: dismissalTypeSchema,
  bowlerId: z8.string().min(1).nullable().optional(),
  fielderId: z8.string().min(1).nullable().optional(),
  secondFielderId: z8.string().min(1).nullable().optional(),
  dismissedAtWicket: z8.number().int().min(1).max(20).nullable().optional()
});
var bowlingRowSchema = z8.object({
  playerId: z8.string().min(1),
  legalBalls: z8.number().int().min(0).max(300),
  maidens: z8.number().int().min(0).max(30),
  runsConceded: z8.number().int().min(0).max(500),
  wickets: z8.number().int().min(0).max(15),
  wides: z8.number().int().min(0).max(100),
  noBalls: z8.number().int().min(0).max(100)
});
var totalsOnlyInningsSchema = z8.object({
  runs: z8.number().int().min(0).max(2e3),
  wickets: z8.number().int().min(0).max(30),
  legalBalls: z8.number().int().min(0).max(3e3)
});
var inningsDraftSchema = z8.object({
  battingTeamId: z8.string().min(1),
  bowlingTeamId: z8.string().min(1),
  mode: z8.enum(["FULL", "TOTALS_ONLY"]).default("FULL"),
  battingRows: z8.array(battingRowSchema).max(30).default([]),
  bowlingRows: z8.array(bowlingRowSchema).max(30).default([]),
  byes: z8.number().int().min(0).max(100),
  legByes: z8.number().int().min(0).max(100),
  penaltyRuns: z8.number().int().min(0).max(100),
  totalRuns: z8.number().int().min(0).max(2e3).nullable().optional(),
  totalsOnly: totalsOnlyInningsSchema.nullable().optional(),
  isDeclared: z8.boolean().optional(),
  targetRuns: z8.number().int().min(1).max(2001).nullable().optional()
});
var teamPlayerInputSchema = z8.object({
  playerId: z8.string().min(1),
  isCaptain: z8.boolean().default(false),
  isWicketkeeper: z8.boolean().default(false),
  didNotBat: z8.boolean().default(false),
  isSubstitute: z8.boolean().default(false)
});
var resultOverrideSchema = z8.object({
  resultType: resultTypeSchema,
  winnerTeamId: z8.string().min(1).nullable().optional(),
  marginType: marginTypeSchema.nullable().optional(),
  marginValue: z8.number().int().min(0).nullable().optional(),
  resultNote: z8.string().trim().max(500).nullable().optional(),
  reason: reasonSchema
});
var scoringDraftSchema = z8.object({
  tossWonByTeamId: z8.string().min(1).nullable().optional(),
  tossDecision: tossDecisionSchema.nullable().optional(),
  teamAPlayers: z8.array(teamPlayerInputSchema).max(20).default([]),
  teamBPlayers: z8.array(teamPlayerInputSchema).max(20).default([]),
  innings: z8.array(inningsDraftSchema).max(2).default([]),
  playerOfMatchId: z8.string().min(1).nullable().optional(),
  resultOverride: resultOverrideSchema.nullable().optional(),
  dataCompleteness: dataCompletenessSchema.default("FULL")
});
var saveDraftInputSchema = z8.object({
  /** Last version the client saw; mismatch = conflict (Section 13). */
  version: z8.number().int().min(0),
  data: scoringDraftSchema
});
var finalizeMatchInputSchema = z8.object({
  /** Optimistic concurrency token; omit for idempotent retries. */
  expectedVersion: z8.number().int().min(0).optional(),
  /** Optional idempotency key; repeated submissions never double-count. */
  idempotencyKey: z8.string().min(8).max(120).optional()
});
var correctScorecardInputSchema = z8.object({
  data: scoringDraftSchema,
  reason: reasonSchema,
  expectedVersion: z8.number().int().min(0).optional()
});
var matchQuerySchema = z8.object({
  tournamentSlug: z8.string().trim().max(140).optional(),
  tournamentId: z8.string().min(1).optional(),
  teamId: z8.string().min(1).optional(),
  playerId: z8.string().min(1).optional(),
  status: z8.enum(["SCHEDULED", "LIVE", "COMPLETED", "ABANDONED", "CANCELLED", "NO_RESULT"]).optional(),
  stage: z8.enum(["LEAGUE", "QUARTER", "SEMI", "FINAL", "OTHER"]).optional(),
  from: z8.coerce.date().optional(),
  to: z8.coerce.date().optional(),
  page: z8.coerce.number().int().min(1).default(1),
  pageSize: z8.coerce.number().int().min(1).max(100).default(20)
});
var awardInputSchema = z8.object({
  type: z8.enum([
    "PLAYER_OF_MATCH",
    "PLAYER_OF_TOURNAMENT",
    "BEST_BATTER",
    "BEST_BOWLER",
    "BEST_FIELDER",
    "CUSTOM"
  ]),
  tournamentId: z8.string().min(1).optional(),
  matchId: z8.string().min(1).optional(),
  playerId: z8.string().min(1),
  note: z8.string().trim().max(500).optional()
}).refine((a) => a.type !== "PLAYER_OF_MATCH", {
  message: "Player of the match is derived from the match record - it cannot be created here.",
  path: ["type"]
}).refine((a) => Boolean(a.tournamentId || a.matchId), {
  message: "An award must belong to a tournament or a match.",
  path: ["tournamentId"]
});

// src/schemas/admin.ts
import { z as z9 } from "zod";
var leaderboardQuerySchema = z9.object({
  scope: z9.enum(["all-time", "tournament"]).default("all-time"),
  tournamentSlug: slugSchema.optional(),
  metric: z9.enum(leaderboardMetrics).default("MOST_RUNS"),
  search: z9.string().trim().max(80).optional(),
  page: z9.coerce.number().int().min(1).default(1),
  pageSize: z9.coerce.number().int().min(1).max(100).default(25)
});
var settingsInputSchema = systemSettingsSchema;
var auditQuerySchema = z9.object({
  actorId: z9.string().min(1).optional(),
  entityType: z9.string().trim().max(60).optional(),
  entityId: z9.string().trim().max(80).optional(),
  action: z9.string().trim().max(80).optional(),
  from: z9.coerce.date().optional(),
  to: z9.coerce.date().optional(),
  page: z9.coerce.number().int().min(1).default(1),
  pageSize: z9.coerce.number().int().min(1).max(100).default(50)
});
var csvImportInputSchema = z9.object({
  kind: z9.enum(["players", "matches"]),
  content: z9.string().min(1).max(4e6),
  /** Dry-run reports errors without writing (Section 16 #12). */
  dryRun: z9.boolean().default(true)
});
var csvExportKindSchema = z9.enum([
  "players",
  "tournaments",
  "teams",
  "matches",
  "batting",
  "bowling",
  "standings",
  "awards"
]);
var dashboardSchema = z9.object({});
export {
  BOWLER_CREDITED_DISMISSALS,
  DEFAULT_SETTINGS,
  EMPTY_BATTING_AGG,
  EMPTY_BOWLING_AGG,
  EMPTY_CAREER_STATS,
  EMPTY_FIELDING_AGG,
  adminResetPasswordInputSchema,
  assignCaptainInputSchema,
  auditQuerySchema,
  awardInputSchema,
  awardTypeSchema,
  awardTypes,
  battingAverage,
  battingRowSchema,
  battingStrikeRate,
  battingStyleSchema,
  battingStyles,
  bowlingAverage,
  bowlingRowSchema,
  bowlingStrikeRate,
  bowlingStyleSchema,
  bowlingStyles,
  buildFirstRound,
  buildLeaderboard,
  canTransitionTournament,
  changePasswordInputSchema,
  compareFigures,
  computeCareer,
  computeInningsTotals,
  computeStandings,
  confirmTeamsInputSchema,
  correctScorecardInputSchema,
  countsAsPlayed,
  countsForEntries,
  createMatchInputSchema,
  createPlayerInputSchema,
  createTournamentInputSchema,
  createUserInputSchema,
  csvExportKindSchema,
  csvImportInputSchema,
  csvToObjects,
  dashboardSchema,
  dataCompletenessSchema,
  dataCompletenessValues,
  decimalOvers,
  deriveResult,
  dismissalTypeSchema,
  dismissalTypes,
  duplicateSearchSchema,
  economyRate,
  finalizeMatchInputSchema,
  foldBatting,
  foldBowling,
  foldFielding,
  formatBowlingOvers,
  formatFigures,
  formatHighScore,
  formatMetric,
  formatOvers,
  generateFixturesInputSchema,
  generateTeamsInputSchema,
  inningsDraftSchema,
  isBattingInnings,
  isBowlerCredited,
  isInningsWicket,
  knockoutSeedOrder,
  knockoutStages,
  knockoutTeamCountSchema,
  knockoutTeamOptions,
  leaderboardMetrics,
  leaderboardQuerySchema,
  loginInputSchema,
  marginTypeSchema,
  marginTypes,
  matchQuerySchema,
  matchStageSchema,
  matchStages,
  matchStatusInputSchema,
  matchStatusSchema,
  matchStatuses,
  mergePlayersInputSchema,
  metricValue,
  orderSchema,
  paginationQuerySchema,
  pairKnockoutWinners,
  parseCsv,
  parseOvers,
  photoUrlSchema,
  playerQuerySchema,
  playerRegistrationInputSchema,
  playingRoleSchema,
  playingRoles,
  reasonSchema,
  registerPlayerSchema,
  registrationActionSchema,
  registrationStatusInputSchema,
  registrationStatusSchema,
  registrationStatuses,
  resolveResult,
  resultOverrideSchema,
  resultTypeSchema,
  resultTypes,
  round1,
  runOutsTotal,
  saveDraftInputSchema,
  scoringDraftSchema,
  scoringRulesFrom,
  selectQualifiers,
  settingsInputSchema,
  slugSchema,
  slugify,
  squadChangeInputSchema,
  systemSettingsSchema,
  teamBalancingModeSchema,
  teamBalancingModes,
  teamPlayerInputSchema,
  teamPreviewSchema,
  toCsv,
  tossDecisionSchema,
  tossDecisions,
  totalsOnlyInningsSchema,
  tournamentQuerySchema,
  tournamentStatusChangeSchema,
  tournamentStatusSchema,
  tournamentStatusTransitions,
  tournamentStatuses,
  updatePlayerInputSchema,
  updateTournamentInputSchema,
  updateUserInputSchema,
  userRoleSchema,
  userRoles,
  validateInnings,
  validateMatchDraft
};
//# sourceMappingURL=index.js.map