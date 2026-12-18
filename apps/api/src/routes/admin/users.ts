import { Router } from "express";
import { hash } from "@node-rs/argon2";
import {
  adminResetPasswordInputSchema,
  createUserInputSchema,
  updateUserInputSchema,
} from "@stepup/shared";
import { prisma } from "../../lib/prisma.js";
import { fail, invalidInput, isSuperAdmin, recordAudit } from "./shared.js";

export const usersRouter = Router();

const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

const safeUserSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  mustChangePassword: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

usersRouter.get("/", async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: safeUserSelect,
      orderBy: { createdAt: "asc" },
    });

    res.set("Cache-Control", "no-store");
    return res.json({
      users,
      canManage: isSuperAdmin(req),
    });
  } catch (error) {
    return next(error);
  }
});

usersRouter.post("/", async (req, res, next) => {
  try {
    if (!isSuperAdmin(req)) {
      return fail(res, 403, "FORBIDDEN", "Only a super admin can add admin accounts.");
    }

    const input = createUserInputSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);

    const existing = await prisma.user.findFirst({
      where: { email: { equals: input.data.email, mode: "insensitive" } },
      select: { id: true },
    });
    if (existing) {
      return fail(res, 409, "EMAIL_EXISTS", "An admin account with this email already exists.");
    }

    const passwordHash = await hash(input.data.password, ARGON2_OPTIONS);
    const created = await prisma.user.create({
      data: {
        email: input.data.email,
        name: input.data.name,
        passwordHash,
        role: input.data.role,
        isActive: true,
        mustChangePassword: input.data.mustChangePassword,
      },
      select: safeUserSelect,
    });

    await recordAudit(req, "USER_CREATE", "User", created.id, {
      after: { email: created.email, name: created.name, role: created.role },
    });

    return res.status(201).json({ user: created });
  } catch (error) {
    return next(error);
  }
});

usersRouter.patch("/:id", async (req, res, next) => {
  try {
    if (!isSuperAdmin(req)) {
      return fail(res, 403, "FORBIDDEN", "Only a super admin can update admin accounts.");
    }

    const targetId = String(req.params.id);
    const input = updateUserInputSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);

    const existing = await prisma.user.findUnique({
      where: { id: targetId },
      select: safeUserSelect,
    });
    if (!existing) return fail(res, 404, "NOT_FOUND", "Admin account not found.");

    if (req.admin?.id === targetId) {
      if (input.data.isActive === false) {
        return fail(res, 400, "SELF_DEACTIVATE", "You cannot disable your own account.");
      }
      if (input.data.role && input.data.role !== "SUPER_ADMIN") {
        return fail(res, 400, "SELF_DEMOTE", "You cannot remove your own super admin role.");
      }
    }

    const removingSuperAdmin =
      existing.role === "SUPER_ADMIN" &&
      existing.isActive &&
      (input.data.isActive === false || input.data.role === "ADMIN");

    if (removingSuperAdmin) {
      const otherSuperAdmin = await prisma.user.findFirst({
        where: {
          role: "SUPER_ADMIN",
          isActive: true,
          id: { not: targetId },
        },
        select: { id: true },
      });
      if (!otherSuperAdmin) {
        return fail(
          res,
          400,
          "LAST_SUPER_ADMIN",
          "Keep at least one active super admin account.",
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id: targetId },
      data: {
        ...(input.data.name !== undefined ? { name: input.data.name } : {}),
        ...(input.data.role !== undefined ? { role: input.data.role } : {}),
        ...(input.data.isActive !== undefined ? { isActive: input.data.isActive } : {}),
      },
      select: safeUserSelect,
    });

    await recordAudit(req, "USER_UPDATE", "User", targetId, {
      before: existing,
      after: updated,
    });

    return res.json({ user: updated });
  } catch (error) {
    return next(error);
  }
});

usersRouter.post("/:id/reset-password", async (req, res, next) => {
  try {
    if (!isSuperAdmin(req)) {
      return fail(res, 403, "FORBIDDEN", "Only a super admin can reset admin passwords.");
    }

    const targetId = String(req.params.id);
    const input = adminResetPasswordInputSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);

    const existing = await prisma.user.findUnique({
      where: { id: targetId },
      select: safeUserSelect,
    });
    if (!existing) return fail(res, 404, "NOT_FOUND", "Admin account not found.");

    const passwordHash = await hash(input.data.password, ARGON2_OPTIONS);
    await prisma.user.update({
      where: { id: targetId },
      data: {
        passwordHash,
        mustChangePassword: input.data.mustChangePassword,
        passwordChangedAt: new Date(),
        failedLoginCount: 0,
        lockedUntil: null,
      },
    });

    await recordAudit(req, "USER_RESET_PASSWORD", "User", targetId, {
      after: { mustChangePassword: input.data.mustChangePassword },
    });

    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});
