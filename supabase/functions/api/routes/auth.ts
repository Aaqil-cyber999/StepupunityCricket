import { Hono } from "hono";
import { eq } from "drizzle-orm";
import {
  changePasswordInputSchema,
  loginInputSchema,
} from "@stepup/shared";
import type { UserRole } from "@stepup/shared";
import { db, schema } from "../lib/db/client.ts";
import {
  clearCsrfCookie,
  clearSessionCookie,
  createCsrfToken,
  createSessionToken,
  hashPassword,
  readAuthToken,
  readCsrfCookie,
  setCsrfCookie,
  setSessionCookie,
  verifyPassword,
  verifySessionToken,
  type SessionUser,
} from "../lib/auth.ts";
import { requireAdmin, type AppVariables } from "../lib/requireAdmin.ts";

const DUMMY_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$Kscd9WR8714yzNiHOpRs1Q$rtcXC1EJylL4QdnRYY1hW29+OUjis2H/7zu6gABjf3E";
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

function toSessionUser(user: {
  id: string;
  email: string;
  name: string;
  role: string;
  mustChangePassword: boolean;
}): SessionUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    mustChangePassword: user.mustChangePassword,
  };
}

export const authRouter = new Hono<{ Variables: AppVariables }>();

authRouter.get("/session", async (c) => {
  c.header("Cache-Control", "no-store");
  const auth = readAuthToken(c);
  if (!auth) {
    clearSessionCookie(c);
    return c.json(
      { error: "AUTH_REQUIRED", message: "No active admin session." },
      401,
    );
  }

  const claims = await verifySessionToken(auth.token);
  if (!claims) {
    clearSessionCookie(c);
    clearCsrfCookie(c);
    return c.json(
      { error: "AUTH_REQUIRED", message: "Your session has expired. Sign in again." },
      401,
    );
  }

  const user = await db.query.users.findFirst({
    where: eq(schema.users.id, claims.sub),
    columns: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      mustChangePassword: true,
    },
  });

  if (!user || !user.isActive) {
    clearSessionCookie(c);
    clearCsrfCookie(c);
    return c.json(
      {
        error: "AUTH_REQUIRED",
        message: "This account is not allowed to access the admin portal.",
      },
      401,
    );
  }

  const csrfToken = readCsrfCookie(c) ?? createCsrfToken();
  setCsrfCookie(c, csrfToken);

  return c.json({
    user: toSessionUser(user),
    csrfToken,
    sessionToken: auth.token,
  });
});

authRouter.post("/login", async (c) => {
  c.header("Cache-Control", "no-store");
  const body = await c.req.json().catch(() => null);
  const input = loginInputSchema.safeParse(body);
  if (!input.success) {
    const issue = input.error.issues[0];
    const isEmailIssue = issue?.path[0] === "email";
    return c.json(
      {
        error: isEmailIssue ? "INVALID_EMAIL" : "INVALID_PASSWORD",
        message: isEmailIssue
          ? "Enter a valid email address."
          : "Enter your password.",
      },
      400,
    );
  }

  const { email, password } = input.data;
  const user = await db.query.users.findFirst({
    where: eq(schema.users.email, email),
  });

  if (!user) {
    await verifyPassword(DUMMY_HASH, password);
    return c.json(
      { error: "INVALID_EMAIL", message: "This email is not registered." },
      401,
    );
  }

  if (!user.isActive) {
    await verifyPassword(DUMMY_HASH, password);
    return c.json(
      {
        error: "ACCOUNT_DISABLED",
        message: "This account has been disabled. Contact a super admin.",
      },
      403,
    );
  }

  if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
    return c.json(
      {
        error: "ACCOUNT_LOCKED",
        message: "This account is temporarily locked. Try again later.",
      },
      423,
    );
  }

  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    const failedLoginCount = user.failedLoginCount + 1;
    await db
      .update(schema.users)
      .set(
        failedLoginCount >= MAX_FAILED_LOGINS
          ? {
              failedLoginCount: 0,
              lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString(),
            }
          : { failedLoginCount },
      )
      .where(eq(schema.users.id, user.id));

    return c.json(
      {
        error: "INVALID_PASSWORD",
        message: "Incorrect password. Please try again.",
      },
      401,
    );
  }

  await db
    .update(schema.users)
    .set({
      failedLoginCount: 0,
      lockedUntil: null,
      lastLoginAt: new Date().toISOString(),
    })
    .where(eq(schema.users.id, user.id));

  const sessionUser = toSessionUser(user);
  const token = await createSessionToken(sessionUser);
  const csrfToken = createCsrfToken();

  setSessionCookie(c, token);
  setCsrfCookie(c, csrfToken);

  return c.json({
    user: sessionUser,
    csrfToken,
    sessionToken: token,
  });
});

authRouter.post("/logout", (c) => {
  c.header("Cache-Control", "no-store");
  clearSessionCookie(c);
  clearCsrfCookie(c);
  return c.json({ ok: true });
});

authRouter.post("/change-password", requireAdmin, async (c) => {
  c.header("Cache-Control", "no-store");
  const body = await c.req.json().catch(() => null);
  const input = changePasswordInputSchema.safeParse(body);
  if (!input.success) {
    return c.json(
      {
        error: "INVALID_INPUT",
        message:
          input.error.issues[0]?.message ??
          "Enter a valid new password of at least 10 characters.",
      },
      400,
    );
  }

  const admin = c.get("admin");
  const user = await db.query.users.findFirst({
    where: eq(schema.users.id, admin.id),
  });
  if (!user) {
    return c.json(
      { error: "AUTH_REQUIRED", message: "Sign in again." },
      401,
    );
  }

  const valid = await verifyPassword(user.passwordHash, input.data.currentPassword);
  if (!valid) {
    return c.json(
      {
        error: "INVALID_PASSWORD",
        message: "Your current password is incorrect.",
      },
      400,
    );
  }

  const passwordHash = await hashPassword(input.data.newPassword);
  await db
    .update(schema.users)
    .set({
      passwordHash,
      mustChangePassword: false,
      passwordChangedAt: new Date().toISOString(),
    })
    .where(eq(schema.users.id, user.id));

  return c.json({
    user: { ...admin, mustChangePassword: false },
  });
});
