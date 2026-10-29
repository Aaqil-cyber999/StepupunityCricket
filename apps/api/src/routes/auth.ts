import { Router } from "express";
import rateLimit from "express-rate-limit";
import { hash, verify } from "@node-rs/argon2";
import {
  changePasswordInputSchema,
  loginInputSchema,
} from "@stepup/shared";
import type { UserRole } from "@stepup/shared";
import { prisma } from "../lib/prisma.js";
import { config } from "../config.js";
import {
  clearCsrfCookie,
  clearSessionCookie,
  createCsrfToken,
  createSessionToken,
  readCookie,
  setCsrfCookie,
  setSessionCookie,
  verifySessionToken,
  type SessionUser,
} from "../auth/session.js";
import { requireAdmin } from "../middleware/requireAdmin.js";

export const authRouter = Router();

const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

// A real argon2 hash is verified for unknown accounts so response timing does
// not reveal whether an e-mail exists.
const DUMMY_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$Kscd9WR8714yzNiHOpRs1Q$rtcXC1EJylL4QdnRYY1hW29+OUjis2H/7zu6gABjf3E";

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

const loginLimiter = rateLimit({
  windowMs: LOCK_MINUTES * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    error: "RATE_LIMITED",
    message: "Too many sign-in attempts. Please wait and try again.",
  },
});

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

function noStore(res: import("express").Response) {
  res.set("Cache-Control", "no-store");
}

/** Returns the current admin session (used by the SPA on boot). */
authRouter.get("/session", async (req, res, next) => {
  noStore(res);
  try {
    const token = readCookie(req, config.cookieName);
    if (!token) {
      clearSessionCookie(res);
      return res.status(401).json({
        error: "AUTH_REQUIRED",
        message: "No active admin session.",
      });
    }

    const claims = await verifySessionToken(token);
    if (!claims) {
      clearSessionCookie(res);
      clearCsrfCookie(res);
      return res.status(401).json({
        error: "AUTH_REQUIRED",
        message: "Your session has expired. Sign in again.",
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: claims.sub },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        mustChangePassword: true,
        lockedUntil: true,
      },
    });

    if (!user || !user.isActive) {
      clearSessionCookie(res);
      clearCsrfCookie(res);
      return res.status(401).json({
        error: "AUTH_REQUIRED",
        message: "This account is not allowed to access the admin portal.",
      });
    }

    const csrfToken =
      readCookie(req, config.csrfCookieName) ?? createCsrfToken();
    setCsrfCookie(res, csrfToken);

    return res.json({
      user: toSessionUser(user),
      csrfToken,
    });
  } catch (error) {
    next(error);
  }
});

/** Validates credentials and issues the httpOnly admin session cookie. */
authRouter.post("/login", loginLimiter, async (req, res, next) => {
  noStore(res);
  try {
    const input = loginInputSchema.safeParse(req.body);
    if (!input.success) {
      // Field-level feedback: tell the browser which input needs attention.
      const issue = input.error.issues[0];
      const isEmailIssue = issue?.path[0] === "email";
      return res.status(400).json({
        error: isEmailIssue ? "INVALID_EMAIL" : "INVALID_PASSWORD",
        message: isEmailIssue
          ? "Enter a valid email address."
          : "Enter your password.",
      });
    }

    const { email, password } = input.data;
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      await verify(DUMMY_HASH, password).catch(() => false);
      return res.status(401).json({
        error: "INVALID_EMAIL",
        message: "This email is not registered.",
      });
    }

    if (!user.isActive) {
      await verify(DUMMY_HASH, password).catch(() => false);
      return res.status(403).json({
        error: "ACCOUNT_DISABLED",
        message: "This account has been disabled. Contact a super admin.",
      });
    }

    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      return res.status(423).json({
        error: "ACCOUNT_LOCKED",
        message: "This account is temporarily locked. Try again later.",
      });
    }

    const valid = await verify(user.passwordHash, password).catch(() => false);
    if (!valid) {
      const failedLoginCount = user.failedLoginCount + 1;
      await prisma.user.update({
        where: { id: user.id },
        data:
          failedLoginCount >= MAX_FAILED_LOGINS
            ? {
                failedLoginCount: 0,
                lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60 * 1000),
              }
            : { failedLoginCount },
      });

      return res.status(401).json({
        error: "INVALID_PASSWORD",
        message: "Incorrect password. Please try again.",
      });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    const sessionUser = toSessionUser(user);
    const token = await createSessionToken(sessionUser);
    const csrfToken = createCsrfToken();

    setSessionCookie(res, token);
    setCsrfCookie(res, csrfToken);

    return res.json({
      user: sessionUser,
      csrfToken,
    });
  } catch (error) {
    next(error);
  }
});

/** Clears both auth cookies. Safe to call without a valid session. */
authRouter.post("/logout", (req, res) => {
  noStore(res);
  clearSessionCookie(res);
  clearCsrfCookie(res);
  return res.json({ ok: true });
});

authRouter.post("/change-password", requireAdmin, async (req, res, next) => {
  noStore(res);
  try {
    const input = changePasswordInputSchema.safeParse(req.body);
    if (!input.success) {
      return res.status(400).json({
        error: "INVALID_INPUT",
        message:
          input.error.issues[0]?.message ??
          "Enter a valid new password of at least 10 characters.",
      });
    }

    const admin = req.admin!;
    const user = await prisma.user.findUnique({ where: { id: admin.id } });
    if (!user) {
      return res.status(401).json({
        error: "AUTH_REQUIRED",
        message: "Sign in again.",
      });
    }

    const valid = await verify(user.passwordHash, input.data.currentPassword).catch(
      () => false,
    );
    if (!valid) {
      return res.status(400).json({
        error: "INVALID_PASSWORD",
        message: "Your current password is incorrect.",
      });
    }

    const passwordHash = await hash(input.data.newPassword, ARGON2_OPTIONS);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        mustChangePassword: false,
        passwordChangedAt: new Date(),
      },
    });

    return res.json({
      user: { ...admin, mustChangePassword: false },
    });
  } catch (error) {
    next(error);
  }
});
