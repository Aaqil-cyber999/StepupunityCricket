import { Hono } from "hono";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import {
  adminResetPasswordInputSchema,
  createUserInputSchema,
  updateUserInputSchema,
} from "@stepup/shared";
import { db, schema } from "../../lib/db/client.ts";
import { hashPassword } from "../../lib/auth.ts";
import type { AppVariables } from "../../lib/requireAdmin.ts";
import { fail, invalidInput, isSuperAdmin, recordAudit } from "./shared.ts";

export const usersRouter = new Hono<{ Variables: AppVariables }>();

const safeUserColumns = {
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

usersRouter.get("/", async (c) => {
  const users = await db.query.users.findMany({
    columns: safeUserColumns,
    orderBy: [asc(schema.users.createdAt)],
  });

  c.header("Cache-Control", "no-store");
  return c.json({
    users,
    canManage: isSuperAdmin(c),
  });
});

usersRouter.post("/", async (c) => {
  if (!isSuperAdmin(c)) {
    return fail(c, 403, "FORBIDDEN", "Only a super admin can add admin accounts.");
  }

  const body = await c.req.json().catch(() => null);
  const input = createUserInputSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);

  const existing = await db.query.users.findFirst({
    where: sql`lower(${schema.users.email}) = lower(${input.data.email})`,
    columns: { id: true },
  });
  if (existing) {
    return fail(c, 409, "EMAIL_EXISTS", "An admin account with this email already exists.");
  }

  const now = new Date();
  const id = crypto.randomUUID();
  const passwordHash = await hashPassword(input.data.password);

  const [created] = await db
    .insert(schema.users)
    .values({
      id,
      email: input.data.email,
      name: input.data.name,
      passwordHash,
      role: input.data.role,
      isActive: true,
      mustChangePassword: input.data.mustChangePassword,
      passwordChangedAt: now,
      createdAt: now,
      updatedAt: now,
    })
    .returning({
      id: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      role: schema.users.role,
      isActive: schema.users.isActive,
      mustChangePassword: schema.users.mustChangePassword,
      lastLoginAt: schema.users.lastLoginAt,
      createdAt: schema.users.createdAt,
      updatedAt: schema.users.updatedAt,
    });

  await recordAudit(c, "USER_CREATE", "User", id, {
    after: { email: created.email, name: created.name, role: created.role },
  });

  return c.json({ user: created }, 201);
});

usersRouter.patch("/:id", async (c) => {
  if (!isSuperAdmin(c)) {
    return fail(c, 403, "FORBIDDEN", "Only a super admin can update admin accounts.");
  }

  const targetId = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const input = updateUserInputSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);

  const existing = await db.query.users.findFirst({
    where: eq(schema.users.id, targetId),
    columns: safeUserColumns,
  });
  if (!existing) return fail(c, 404, "NOT_FOUND", "Admin account not found.");

  const currentAdmin = c.get("admin");
  if (currentAdmin.id === targetId) {
    if (input.data.isActive === false) {
      return fail(c, 400, "SELF_DEACTIVATE", "You cannot disable your own account.");
    }
    if (input.data.role && input.data.role !== "SUPER_ADMIN") {
      return fail(c, 400, "SELF_DEMOTE", "You cannot remove your own super admin role.");
    }
  }

  const removingSuperAdmin =
    existing.role === "SUPER_ADMIN" &&
    existing.isActive &&
    (input.data.isActive === false || input.data.role === "ADMIN");

  if (removingSuperAdmin) {
    const [otherSuperAdmin] = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(
        and(
          eq(schema.users.role, "SUPER_ADMIN"),
          eq(schema.users.isActive, true),
          ne(schema.users.id, targetId),
        ),
      )
      .limit(1);
    if (!otherSuperAdmin) {
      return fail(
        c,
        400,
        "LAST_SUPER_ADMIN",
        "Keep at least one active super admin account.",
      );
    }
  }

  const updateSet: Partial<typeof schema.users.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (input.data.name !== undefined) updateSet.name = input.data.name;
  if (input.data.role !== undefined) updateSet.role = input.data.role;
  if (input.data.isActive !== undefined) updateSet.isActive = input.data.isActive;

  const [updated] = await db
    .update(schema.users)
    .set(updateSet)
    .where(eq(schema.users.id, targetId))
    .returning({
      id: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      role: schema.users.role,
      isActive: schema.users.isActive,
      mustChangePassword: schema.users.mustChangePassword,
      lastLoginAt: schema.users.lastLoginAt,
      createdAt: schema.users.createdAt,
      updatedAt: schema.users.updatedAt,
    });

  await recordAudit(c, "USER_UPDATE", "User", targetId, {
    before: existing,
    after: updated,
  });

  return c.json({ user: updated });
});

usersRouter.post("/:id/reset-password", async (c) => {
  if (!isSuperAdmin(c)) {
    return fail(c, 403, "FORBIDDEN", "Only a super admin can reset admin passwords.");
  }

  const targetId = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const input = adminResetPasswordInputSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);

  const existing = await db.query.users.findFirst({
    where: eq(schema.users.id, targetId),
    columns: safeUserColumns,
  });
  if (!existing) return fail(c, 404, "NOT_FOUND", "Admin account not found.");

  const now = new Date();
  const passwordHash = await hashPassword(input.data.password);

  await db
    .update(schema.users)
    .set({
      passwordHash,
      mustChangePassword: input.data.mustChangePassword,
      passwordChangedAt: now,
      failedLoginCount: 0,
      lockedUntil: null,
      updatedAt: now,
    })
    .where(eq(schema.users.id, targetId));

  await recordAudit(c, "USER_RESET_PASSWORD", "User", targetId, {
    after: { mustChangePassword: input.data.mustChangePassword },
  });

  return c.json({ ok: true });
});
