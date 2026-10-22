import { z } from "zod";
import {
  dataCompletenessSchema,
  dismissalTypeSchema,
  marginTypeSchema,
  resultTypeSchema,
  tossDecisionSchema,
} from "../enums";
import { reasonSchema } from "./common";

// ---------------------------------------------------------------------------
// Scoring wizard payload - autosaved as a draft, validated live, and posted
// for finalize. Version carries optimistic concurrency (Section 13).
// ---------------------------------------------------------------------------

export const battingRowSchema = z.object({
  playerId: z.string().min(1),
  battingPosition: z.number().int().min(1).max(24),
  runs: z.number().int().min(0).max(500),
  balls: z.number().int().min(0).max(500),
  fours: z.number().int().min(0).max(100),
  sixes: z.number().int().min(0).max(100),
  dismissalType: dismissalTypeSchema,
  bowlerId: z.string().min(1).nullable().optional(),
  fielderId: z.string().min(1).nullable().optional(),
  secondFielderId: z.string().min(1).nullable().optional(),
  dismissedAtWicket: z.number().int().min(1).max(20).nullable().optional(),
});
export type BattingRowSchema = z.infer<typeof battingRowSchema>;

export const bowlingRowSchema = z.object({
  playerId: z.string().min(1),
  legalBalls: z.number().int().min(0).max(300),
  maidens: z.number().int().min(0).max(30),
  runsConceded: z.number().int().min(0).max(500),
  wickets: z.number().int().min(0).max(15),
  wides: z.number().int().min(0).max(100),
  noBalls: z.number().int().min(0).max(100),
});
export type BowlingRowSchema = z.infer<typeof bowlingRowSchema>;

export const totalsOnlyInningsSchema = z.object({
  runs: z.number().int().min(0).max(2000),
  wickets: z.number().int().min(0).max(30),
  legalBalls: z.number().int().min(0).max(3000),
});

export const inningsDraftSchema = z.object({
  battingTeamId: z.string().min(1),
  bowlingTeamId: z.string().min(1),
  mode: z.enum(["FULL", "TOTALS_ONLY"]).default("FULL"),
  battingRows: z.array(battingRowSchema).max(30).default([]),
  bowlingRows: z.array(bowlingRowSchema).max(30).default([]),
  byes: z.number().int().min(0).max(100),
  legByes: z.number().int().min(0).max(100),
  penaltyRuns: z.number().int().min(0).max(100),
  totalRuns: z.number().int().min(0).max(2000).nullable().optional(),
  totalsOnly: totalsOnlyInningsSchema.nullable().optional(),
  isDeclared: z.boolean().optional(),
  targetRuns: z.number().int().min(1).max(2001).nullable().optional(),
});
export type InningsDraftSchema = z.infer<typeof inningsDraftSchema>;

export const teamPlayerInputSchema = z.object({
  playerId: z.string().min(1),
  isCaptain: z.boolean().default(false),
  isWicketkeeper: z.boolean().default(false),
  didNotBat: z.boolean().default(false),
  isSubstitute: z.boolean().default(false),
});
export type TeamPlayerSchema = z.infer<typeof teamPlayerInputSchema>;

export const resultOverrideSchema = z.object({
  resultType: resultTypeSchema,
  winnerTeamId: z.string().min(1).nullable().optional(),
  marginType: marginTypeSchema.nullable().optional(),
  marginValue: z.number().int().min(0).nullable().optional(),
  resultNote: z.string().trim().max(500).nullable().optional(),
  reason: reasonSchema,
});
export type ResultOverrideInput = z.infer<typeof resultOverrideSchema>;

export const scoringDraftSchema = z.object({
  tossWonByTeamId: z.string().min(1).nullable().optional(),
  tossDecision: tossDecisionSchema.nullable().optional(),
  teamAPlayers: z.array(teamPlayerInputSchema).max(20).default([]),
  teamBPlayers: z.array(teamPlayerInputSchema).max(20).default([]),
  innings: z.array(inningsDraftSchema).max(2).default([]),
  playerOfMatchId: z.string().min(1).nullable().optional(),
  resultOverride: resultOverrideSchema.nullable().optional(),
  dataCompleteness: dataCompletenessSchema.default("FULL"),
});
export type ScoringDraft = z.infer<typeof scoringDraftSchema>;

export const saveDraftInputSchema = z.object({
  /** Last version the client saw; mismatch = conflict (Section 13). */
  version: z.number().int().min(0),
  data: scoringDraftSchema,
});
export type SaveDraftInput = z.infer<typeof saveDraftInputSchema>;

export const finalizeMatchInputSchema = z.object({
  /** Optimistic concurrency token; omit for idempotent retries. */
  expectedVersion: z.number().int().min(0).optional(),
  /** Optional idempotency key; repeated submissions never double-count. */
  idempotencyKey: z.string().min(8).max(120).optional(),
});
export type FinalizeMatchInput = z.infer<typeof finalizeMatchInputSchema>;

export const correctScorecardInputSchema = z.object({
  data: scoringDraftSchema,
  reason: reasonSchema,
  expectedVersion: z.number().int().min(0).optional(),
});
export type CorrectScorecardInput = z.infer<typeof correctScorecardInputSchema>;

export const matchQuerySchema = z.object({
  tournamentSlug: z.string().trim().max(140).optional(),
  tournamentId: z.string().min(1).optional(),
  teamId: z.string().min(1).optional(),
  playerId: z.string().min(1).optional(),
  status: z
    .enum(["SCHEDULED", "LIVE", "COMPLETED", "ABANDONED", "CANCELLED", "NO_RESULT"])
    .optional(),
  stage: z.enum(["LEAGUE", "QUARTER", "SEMI", "FINAL", "OTHER"]).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type MatchQuery = z.infer<typeof matchQuerySchema>;

export const awardInputSchema = z
  .object({
    type: z.enum([
      "PLAYER_OF_MATCH",
      "PLAYER_OF_TOURNAMENT",
      "BEST_BATTER",
      "BEST_BOWLER",
      "BEST_FIELDER",
      "CUSTOM",
    ]),
    tournamentId: z.string().min(1).optional(),
    matchId: z.string().min(1).optional(),
    playerId: z.string().min(1),
    note: z.string().trim().max(500).optional(),
  })
  .refine((a) => a.type !== "PLAYER_OF_MATCH", {
    message: "Player of the match is derived from the match record - it cannot be created here.",
    path: ["type"],
  })
  .refine((a) => Boolean(a.tournamentId || a.matchId), {
    message: "An award must belong to a tournament or a match.",
    path: ["tournamentId"],
  });
export type AwardInput = z.infer<typeof awardInputSchema>;
