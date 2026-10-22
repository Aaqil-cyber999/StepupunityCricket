import { z } from "zod";
import { userRoleSchema } from "../enums";

export const loginInputSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

export const changePasswordInputSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z
    .string()
    .min(10, "New password must be at least 10 characters.")
    .max(128)
    .regex(/[A-Za-z]/, "Must contain a letter")
    .regex(/[0-9]/, "Must contain a digit"),
});
export type ChangePasswordInput = z.infer<typeof changePasswordInputSchema>;

export const createUserInputSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  name: z.string().trim().min(1).max(120),
  password: z.string().min(10).max(128),
  role: userRoleSchema.default("ADMIN"),
  mustChangePassword: z.boolean().default(true),
});
export type CreateUserInput = z.infer<typeof createUserInputSchema>;

export const updateUserInputSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  role: userRoleSchema.optional(),
  isActive: z.boolean().optional(),
});
export type UpdateUserInput = z.infer<typeof updateUserInputSchema>;

export const adminResetPasswordInputSchema = z.object({
  password: z.string().min(10).max(128),
  mustChangePassword: z.boolean().default(true),
});
export type AdminResetPasswordInput = z.infer<typeof adminResetPasswordInputSchema>;

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: "ADMIN" | "SUPER_ADMIN";
  mustChangePassword: boolean;
}
