import type { NextFunction, Request, Response } from "express";
import type { UserRole } from "@stepup/shared";
import { prisma } from "../lib/prisma.js";
import {
  hasValidCsrf,
  isMutation,
  readCookie,
  verifySessionToken,
} from "../auth/session.js";
import { config } from "../config.js";

function unauthorized(res: Response, message = "Sign in to the admin portal.") {
  return res.status(401).json({
    error: "AUTH_REQUIRED",
    message,
  });
}

/**
 * Verifies the httpOnly session cookie against the database on every request,
 * so deactivating a user or changing a role takes effect immediately. All
 * mutating admin requests must also carry a matching CSRF token.
 */
export async function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const token = readCookie(req, config.cookieName);
    if (!token) return unauthorized(res);

    const claims = await verifySessionToken(token);
    if (!claims) return unauthorized(res, "Your session has expired. Sign in again.");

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
      return unauthorized(res, "This account is not allowed to access the admin portal.");
    }

    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      return res.status(423).json({
        error: "ACCOUNT_LOCKED",
        message: "This account is temporarily locked. Try again later.",
      });
    }

    req.admin = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as UserRole,
      mustChangePassword: user.mustChangePassword,
    };

    if (isMutation(req) && !hasValidCsrf(req)) {
      return res.status(403).json({
        error: "CSRF_INVALID",
        message: "Your request could not be verified. Refresh the page and try again.",
      });
    }

    next();
  } catch (error) {
    next(error);
  }
}
