import { z } from "zod";
import { teamBalancingModes } from "./enums";

// ---------------------------------------------------------------------------
// Configurable system settings (Section 8). Defaults are the "sensible
// defaults" chosen in /docs/decisions.md. Persisted as SystemSetting rows
// (JSON values) and editable by SUPER_ADMIN.
// ---------------------------------------------------------------------------

export const systemSettingsSchema = z.object({
  /** Runs penalised for a wide. */
  wideRuns: z.number().int().min(0).max(10).default(1),
  /** Runs penalised for a no-ball. */
  noBallRuns: z.number().int().min(0).max(10).default(1),
  /** Legal balls in one over. */
  ballsPerOver: z.number().int().min(1).max(12).default(6),
  /** Max overs (in whole overs) a bowler may bowl per innings; null = unlimited. */
  maxOversPerBowler: z.number().int().min(1).max(60).nullable().default(null),
  /** Default points used when creating a tournament. */
  pointsForWin: z.number().int().min(0).max(10).default(2),
  pointsForTie: z.number().int().min(0).max(10).default(1),
  pointsForNoResult: z.number().int().min(0).max(10).default(0),
  /** Include net run rate in standings tie-breaking. */
  nrrEnabled: z.boolean().default(true),
  /** Minimum innings before a batting/bowling average may rank on leaderboards. */
  minInningsForAverages: z.number().int().min(1).max(100).default(3),
  /** Minimum legal balls before strike rate / economy may rank on leaderboards. */
  minBallsForRateRankings: z.number().int().min(1).max(1000).default(30),
  /** Do tied matches count as "played" in standings? */
  countTiedMatchesAsPlayed: z.boolean().default(true),
  /** Do no-results (with at least one legal ball bowled) count as played? */
  countNoResultMatchesAsPlayed: z.boolean().default(true),
  /** Are draft scores of LIVE matches visible to the public? */
  showLiveScoresPublicly: z.boolean().default(true),
  /** Default team-balancing mode offered by the team builder. */
  teamBalancingMode: z.enum(teamBalancingModes).default("balanced"),
  /** Default max squad size when creating a tournament. */
  defaultMaxSquadSize: z.number().int().min(2).max(30).default(15),
  /** Default overs per innings when creating a tournament. */
  defaultOversPerInnings: z.number().int().min(1).max(90).default(20),
  /** Default players per side when creating a tournament. */
  defaultPlayersPerSide: z.number().int().min(2).max(15).default(11),
});

export type SystemSettings = z.infer<typeof systemSettingsSchema>;

export const DEFAULT_SETTINGS: SystemSettings = systemSettingsSchema.parse({});

/** The subset of settings that scoring validation needs. */
export interface ScoringRules {
  ballsPerOver: number;
  wideRuns: number;
  noBallRuns: number;
  maxOversPerBowler: number | null;
  playersPerSide: number;
  oversPerInnings: number;
}

export function scoringRulesFrom(
  settings: SystemSettings,
  tournament: { oversPerInnings: number; playersPerSide: number },
): ScoringRules {
  return {
    ballsPerOver: settings.ballsPerOver,
    wideRuns: settings.wideRuns,
    noBallRuns: settings.noBallRuns,
    maxOversPerBowler: settings.maxOversPerBowler,
    playersPerSide: tournament.playersPerSide,
    oversPerInnings: tournament.oversPerInnings,
  };
}
