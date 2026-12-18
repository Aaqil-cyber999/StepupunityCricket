import { z } from "zod";
import {
  matchStageSchema,
  registrationStatusSchema,
  teamBalancingModes,
  tournamentStatusSchema,
} from "../enums";
import { knockoutTeamCountSchema } from "../playoffs";
import { DEFAULT_SETTINGS } from "../settings";
import { reasonSchema } from "./common";

export const createTournamentInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  status: tournamentStatusSchema.default("DRAFT"),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().optional().nullable(),
  venue: z.string().trim().min(1).max(160),
  oversPerInnings: z.number().int().min(1).max(90).default(DEFAULT_SETTINGS.defaultOversPerInnings),
  playersPerSide: z.number().int().min(2).max(15).default(DEFAULT_SETTINGS.defaultPlayersPerSide),
  maxSquadSize: z.number().int().min(2).max(30).default(DEFAULT_SETTINGS.defaultMaxSquadSize),
  maxTeams: z.number().int().min(2).max(64).optional().nullable(),
  pointsForWin: z.number().int().min(0).max(10).default(DEFAULT_SETTINGS.pointsForWin),
  pointsForTie: z.number().int().min(0).max(10).default(DEFAULT_SETTINGS.pointsForTie),
  pointsForNoResult: z.number().int().min(0).max(10).default(DEFAULT_SETTINGS.pointsForNoResult),
  knockoutTeams: knockoutTeamCountSchema.default(0),
  notes: z.string().trim().max(4000).optional(),
});
export type CreateTournamentInput = z.infer<typeof createTournamentInputSchema>;

export const updateTournamentInputSchema = createTournamentInputSchema.partial();
export type UpdateTournamentInput = z.infer<typeof updateTournamentInputSchema>;

export const tournamentStatusChangeSchema = z.object({
  status: tournamentStatusSchema,
  reason: reasonSchema.optional(),
});
export type TournamentStatusChange = z.infer<typeof tournamentStatusChangeSchema>;

export const tournamentQuerySchema = z.object({
  status: tournamentStatusSchema.optional(),
  year: z.coerce.number().int().min(1900).max(2200).optional(),
  upcoming: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(12),
});
export type TournamentQuery = z.infer<typeof tournamentQuerySchema>;

// --- registration ----------------------------------------------------------

export const registerPlayerSchema = z.object({
  playerId: z.string().min(1),
  skillRating: z.number().int().min(1).max(5).optional(),
});
export type RegisterPlayerInput = z.infer<typeof registerPlayerSchema>;

export const registrationStatusInputSchema = z.object({
  status: registrationStatusSchema,
  reason: reasonSchema.optional(),
});

// --- team builder ----------------------------------------------------------

export const teamPreviewSchema = z.object({
  name: z.string().trim().min(1).max(60),
  colorHex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Colour must be a #rrggbb hex value."),
  captainPlayerId: z.string().min(1).nullable().optional(),
  viceCaptainPlayerId: z.string().min(1).nullable().optional(),
  playerIds: z.array(z.string().min(1)).min(1),
});
export type TeamPreview = z.infer<typeof teamPreviewSchema>;

export const generateTeamsInputSchema = z.object({
  mode: z.enum(teamBalancingModes),
  teamCount: z.number().int().min(2).max(16),
  /** Visible seed for random mode so the shuffle is reproducible. */
  seed: z.string().trim().min(1).max(64).optional(),
  /** Optional custom names/colours; otherwise generated (Team 1, Team 2...). */
  teams: z.array(teamPreviewSchema).optional(),
});
export type GenerateTeamsInput = z.infer<typeof generateTeamsInputSchema>;

export const confirmTeamsInputSchema = z.object({
  teams: z.array(teamPreviewSchema).min(2),
});
export type ConfirmTeamsInput = z.infer<typeof confirmTeamsInputSchema>;

export const squadChangeInputSchema = z.object({
  playerId: z.string().min(1),
  reason: reasonSchema,
});
export type SquadChangeInput = z.infer<typeof squadChangeInputSchema>;

export const assignCaptainInputSchema = z.object({
  captainPlayerId: z.string().min(1).nullable(),
  viceCaptainPlayerId: z.string().min(1).nullable().optional(),
  reason: reasonSchema.optional(),
});

// --- fixtures --------------------------------------------------------------

export const createMatchInputSchema = z.object({
  stage: matchStageSchema.default("LEAGUE"),
  teamAId: z.string().min(1),
  teamBId: z.string().min(1),
  scheduledAt: z.coerce.date(),
  venue: z.string().trim().max(160).optional(),
  round: z.number().int().min(1).max(100).optional(),
});
export type CreateMatchInput = z.infer<typeof createMatchInputSchema>;

export const generateFixturesInputSchema = z
  .object({
    roundRobin: z.boolean().default(true),
    /** Ordered team ids for an optional single knockout round. */
    knockoutTeamIds: z.array(z.string().min(1)).max(8).optional(),
    stage: z.enum(["QUARTER", "SEMI", "FINAL", "OTHER"]).default("SEMI"),
    startDate: z.coerce.date(),
    daysBetweenRounds: z.number().int().min(0).max(30).default(3),
    venue: z.string().trim().max(160).optional(),
  })
  .refine((v) => v.roundRobin || (v.knockoutTeamIds && v.knockoutTeamIds.length >= 2), {
    message: "Pick round-robin, a knockout bracket with at least 2 teams, or both.",
  });
export type GenerateFixturesInput = z.infer<typeof generateFixturesInputSchema>;

export const matchStatusInputSchema = z.object({
  status: z.enum(["SCHEDULED", "LIVE", "COMPLETED", "ABANDONED", "CANCELLED", "NO_RESULT"]),
  reason: reasonSchema.optional(),
  scheduledAt: z.coerce.date().optional(),
  resultType: z
    .enum(["WIN", "TIE", "NO_RESULT", "ABANDONED", "FORFEIT", "SUPER_OVER"])
    .optional(),
  winnerTeamId: z.string().min(1).nullable().optional(),
  marginType: z.enum(["RUNS", "WICKETS"]).nullable().optional(),
  marginValue: z.number().int().min(0).nullable().optional(),
  resultNote: z.string().trim().max(500).nullable().optional(),
});
export type MatchStatusInput = z.infer<typeof matchStatusInputSchema>;
