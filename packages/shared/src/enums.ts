import { z } from "zod";

// ---------------------------------------------------------------------------
// Domain enumerations. Values mirror the Prisma schema enums exactly so the
// same string literals flow through API, UI and database.
// ---------------------------------------------------------------------------

export const userRoles = ["ADMIN", "SUPER_ADMIN"] as const;
export const userRoleSchema = z.enum(userRoles);
export type UserRole = (typeof userRoles)[number];

export const playingRoles = [
  "BATTER",
  "BOWLER",
  "ALL_ROUNDER",
  "WICKET_KEEPER",
] as const;
export const playingRoleSchema = z.enum(playingRoles);
export type PlayingRole = (typeof playingRoles)[number];

export const battingStyles = ["RIGHT_HAND", "LEFT_HAND"] as const;
export const battingStyleSchema = z.enum(battingStyles);
export type BattingStyle = (typeof battingStyles)[number];

export const bowlingStyles = [
  "NONE",
  "RIGHT_ARM_MEDIUM",
  "RIGHT_ARM_FAST",
  "RIGHT_ARM_OFF_BREAK",
  "RIGHT_ARM_LEG_BREAK",
  "LEFT_ARM_MEDIUM",
  "LEFT_ARM_FAST",
  "LEFT_ARM_ORTHODOX",
  "RIGHT_ARM",
  "LEFT_ARM",
] as const;
export const bowlingStyleSchema = z.enum(bowlingStyles);
export type BowlingStyle = (typeof bowlingStyles)[number];

export const tournamentStatuses = [
  "DRAFT",
  "REGISTRATION_OPEN",
  "TEAMS_PENDING",
  "TEAMS_CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "POSTPONED",
  "CANCELLED",
] as const;
export const tournamentStatusSchema = z.enum(tournamentStatuses);
export type TournamentStatus = (typeof tournamentStatuses)[number];

/** Allowed status transitions for a tournament. */
export const tournamentStatusTransitions: Record<TournamentStatus, TournamentStatus[]> = {
  DRAFT: ["REGISTRATION_OPEN", "POSTPONED", "CANCELLED"],
  REGISTRATION_OPEN: ["DRAFT", "TEAMS_PENDING", "POSTPONED", "CANCELLED"],
  TEAMS_PENDING: ["REGISTRATION_OPEN", "TEAMS_CONFIRMED", "POSTPONED", "CANCELLED"],
  TEAMS_CONFIRMED: ["TEAMS_PENDING", "IN_PROGRESS", "POSTPONED", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "POSTPONED", "CANCELLED"],
  COMPLETED: [],
  POSTPONED: ["DRAFT", "REGISTRATION_OPEN", "TEAMS_PENDING", "TEAMS_CONFIRMED", "IN_PROGRESS", "CANCELLED"],
  CANCELLED: ["DRAFT"],
};

export function canTransitionTournament(from: TournamentStatus, to: TournamentStatus): boolean {
  return tournamentStatusTransitions[from]!.includes(to);
}

export const registrationStatuses = ["REGISTERED", "WITHDRAWN"] as const;
export const registrationStatusSchema = z.enum(registrationStatuses);
export type RegistrationStatus = (typeof registrationStatuses)[number];

export const matchStages = [
  "LEAGUE",
  "ROUND_OF_16",
  "QUARTER",
  "SEMI",
  "FINAL",
  "OTHER",
] as const;
export const matchStageSchema = z.enum(matchStages);
export type MatchStage = (typeof matchStages)[number];

export const matchStatuses = [
  "SCHEDULED",
  "LIVE",
  "COMPLETED",
  "ABANDONED",
  "CANCELLED",
  "NO_RESULT",
] as const;
export const matchStatusSchema = z.enum(matchStatuses);
export type MatchStatus = (typeof matchStatuses)[number];

export const resultTypes = [
  "WIN",
  "TIE",
  "NO_RESULT",
  "ABANDONED",
  "FORFEIT",
  "SUPER_OVER",
] as const;
export const resultTypeSchema = z.enum(resultTypes);
export type ResultType = (typeof resultTypes)[number];

export const marginTypes = ["RUNS", "WICKETS"] as const;
export const marginTypeSchema = z.enum(marginTypes);
export type MarginType = (typeof marginTypes)[number];

export const tossDecisions = ["BAT", "BOWL"] as const;
export const tossDecisionSchema = z.enum(tossDecisions);
export type TossDecision = (typeof tossDecisions)[number];

export const dataCompletenessValues = ["FULL", "TOTALS_ONLY", "PARTIAL"] as const;
export const dataCompletenessSchema = z.enum(dataCompletenessValues);
export type DataCompleteness = (typeof dataCompletenessValues)[number];

export const dismissalTypes = [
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
  "DID_NOT_BAT",
] as const;
export const dismissalTypeSchema = z.enum(dismissalTypes);
export type DismissalType = (typeof dismissalTypes)[number];

export const awardTypes = [
  "PLAYER_OF_MATCH",
  "PLAYER_OF_TOURNAMENT",
  "BEST_BATTER",
  "BEST_BOWLER",
  "BEST_FIELDER",
  "CUSTOM",
] as const;
export const awardTypeSchema = z.enum(awardTypes);
export type AwardType = (typeof awardTypes)[number];

export const teamBalancingModes = ["random", "balanced", "manual"] as const;
export const teamBalancingModeSchema = z.enum(teamBalancingModes);
export type TeamBalancingMode = (typeof teamBalancingModes)[number];

/** Dismissals credited to the bowler (Section 7). */
export const BOWLER_CREDITED_DISMISSALS: readonly DismissalType[] = [
  "BOWLED",
  "CAUGHT",
  "LBW",
  "STUMPED",
  "HIT_WICKET",
];

export function isBowlerCredited(dismissal: DismissalType): boolean {
  return BOWLER_CREDITED_DISMISSALS.includes(dismissal);
}

/** Dismissals that count as a lost wicket for the batting side. */
export function isInningsWicket(dismissal: DismissalType): boolean {
  return dismissal !== "NOT_OUT" && dismissal !== "RETIRED_HURT" && dismissal !== "DID_NOT_BAT";
}

/** The player actually faced an innings (DID_NOT_BAT rows are not innings). */
export function isBattingInnings(dismissal: DismissalType): boolean {
  return dismissal !== "DID_NOT_BAT";
}
