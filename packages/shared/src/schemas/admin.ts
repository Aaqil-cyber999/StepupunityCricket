import { z } from "zod";
import { leaderboardMetrics } from "../stats/leaderboard";
import { systemSettingsSchema } from "../settings";
import { slugSchema } from "./common";

export const leaderboardQuerySchema = z.object({
  scope: z.enum(["all-time", "tournament"]).default("all-time"),
  tournamentSlug: slugSchema.optional(),
  metric: z.enum(leaderboardMetrics).default("MOST_RUNS"),
  search: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export type LeaderboardQuery = z.infer<typeof leaderboardQuerySchema>;

export const settingsInputSchema = systemSettingsSchema;
export type SettingsInput = z.infer<typeof settingsInputSchema>;

export const auditQuerySchema = z.object({
  actorId: z.string().min(1).optional(),
  entityType: z.string().trim().max(60).optional(),
  entityId: z.string().trim().max(80).optional(),
  action: z.string().trim().max(80).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});
export type AuditQuery = z.infer<typeof auditQuerySchema>;

export const csvImportInputSchema = z.object({
  kind: z.enum(["players", "matches"]),
  content: z.string().min(1).max(4_000_000),
  /** Dry-run reports errors without writing (Section 16 #12). */
  dryRun: z.boolean().default(true),
});
export type CsvImportInput = z.infer<typeof csvImportInputSchema>;

export const csvExportKindSchema = z.enum([
  "players",
  "tournaments",
  "teams",
  "matches",
  "batting",
  "bowling",
  "standings",
  "awards",
]);

export const dashboardSchema = z.object({});
