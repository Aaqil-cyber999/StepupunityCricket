import { z } from "zod";
import { battingStyleSchema, bowlingStyleSchema, playingRoleSchema } from "../enums";

export const createPlayerInputSchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  displayName: z.string().trim().min(1).max(80).optional(),
  playingRole: playingRoleSchema,
  battingStyle: battingStyleSchema,
  bowlingStyle: bowlingStyleSchema.default("NONE"),
  bio: z.string().trim().max(2000).optional(),
  dateOfBirth: z.coerce.date().optional(),
});
export type CreatePlayerInput = z.infer<typeof createPlayerInputSchema>;

export const updatePlayerInputSchema = createPlayerInputSchema.partial().extend({
  isActive: z.boolean().optional(),
});
export type UpdatePlayerInput = z.infer<typeof updatePlayerInputSchema>;

export const mergePlayersInputSchema = z
  .object({
    winnerId: z.string().min(1),
    loserId: z.string().min(1),
    reason: z.string().trim().min(5).max(1000),
  })
  .refine((v) => v.winnerId !== v.loserId, {
    message: "Winner and loser must be different players.",
    path: ["loserId"],
  });
export type MergePlayersInput = z.infer<typeof mergePlayersInputSchema>;

export const playerQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  role: playingRoleSchema.optional(),
  active: z.enum(["true", "false"]).optional(),
  sort: z.enum(["name", "runs", "wickets", "catches", "newest"]).default("name"),
  order: z.enum(["asc", "desc"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type PlayerQuery = z.infer<typeof playerQuerySchema>;

export const duplicateSearchSchema = z.object({
  name: z.string().trim().min(2).max(140),
});
