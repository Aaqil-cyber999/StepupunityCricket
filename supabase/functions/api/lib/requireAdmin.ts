import type { MiddlewareHandler } from "hono";
import { eq } from "drizzle-orm";
import type { UserRole } from "@stepup/shared";
import { db, schema } from "./db/client.ts";
import {
  hasValidCsrf,
  readAuthToken,
  verifySessionToken,
  type SessionUser,
} from "./auth.ts";

export type AppVariables = {
  admin: SessionUser;
};

export const requireAdmin: MiddlewareHandler<{ Variables: AppVariables }> = async (
  c,
  next,
) => {
  const auth = readAuthToken(c);
  if (!auth) {
    return c.json(
      { error: "AUTH_REQUIRED", message: "Sign in to the admin portal." },
      401,
    );
  }

  const claims = await verifySessionToken(auth.token);
  if (!claims) {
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
      lockedUntil: true,
    },
  });

  if (!user || !user.isActive) {
    return c.json(
      {
        error: "AUTH_REQUIRED",
        message: "This account is not allowed to access the admin portal.",
      },
      401,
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

  c.set("admin", {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    mustChangePassword: user.mustChangePassword,
  });

  const method = c.req.method.toUpperCase();
  if (!auth.viaBearer && !["GET", "HEAD", "OPTIONS"].includes(method) && !hasValidCsrf(c)) {
    return c.json(
      {
        error: "CSRF_INVALID",
        message: "Your request could not be verified. Refresh the page and try again.",
      },
      403,
    );
  }

  await next();
};
