import { z } from "zod";
import { battingStyleSchema, bowlingStyleSchema, playingRoleSchema } from "../enums";

/**
 * A profile photo is either a file managed by this API (`/uploads/...`), a
 * Supabase Storage public object, or another secure https URL. The database
 * only ever stores this reference - never the image bytes.
 */
export const photoUrlSchema = z
  .string()
  .trim()
  .max(500, "Photo URL must be 500 characters or fewer.")
  .refine(
    (value) =>
      value === "" ||
      value.startsWith("/uploads/") ||
      /^https:\/\/[^\s]+$/i.test(value),
    { message: "Photo must be an uploaded photo or a secure https URL." },
  );

export const createPlayerInputSchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  displayName: z.string().trim().min(1).max(80).optional(),
  playingRole: playingRoleSchema,
  battingStyle: battingStyleSchema,
  bowlingStyle: bowlingStyleSchema.default("NONE"),
  bio: z.string().trim().max(2000).optional(),
  dateOfBirth: z.coerce.date().optional(),
  photoUrl: photoUrlSchema.optional().nullable(),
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

export const playerRegistrationInputSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
  contactNumber: z.string().trim().min(7, "Contact number must be at least 7 digits").max(20),
  playingRole: playingRoleSchema,
  photoUrl: photoUrlSchema.optional().nullable(),
  bio: z.string().trim().max(2000).optional().nullable(),
});
export type PlayerRegistrationInput = z.infer<typeof playerRegistrationInputSchema>;

export const registrationActionSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});
export type RegistrationAction = z.infer<typeof registrationActionSchema>;
