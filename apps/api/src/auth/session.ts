import { randomBytes, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { parse as parseCookie, serialize as serializeCookie } from "cookie";
import { SignJWT, jwtVerify } from "jose";
import type { UserRole } from "@stepup/shared";
import { config } from "../config.js";

const secret = new TextEncoder().encode(config.jwtSecret);

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  mustChangePassword: boolean;
}

interface SessionClaims {
  sub: string;
  email: string;
  role: UserRole;
}

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  return parseCookie(header)[name];
}

export async function createSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    email: user.email,
    role: user.role,
  } satisfies Omit<SessionClaims, "sub">)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(config.jwtExpiresIn)
    .sign(secret);
}

export async function verifySessionToken(
  token: string,
): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
    });
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      (payload.role !== "ADMIN" && payload.role !== "SUPER_ADMIN")
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
    };
  } catch {
    return null;
  }
}

function baseCookie(maxAge: number) {
  return {
    path: "/",
    sameSite: config.cookieSameSite,
    // SameSite=None is only accepted by browsers on secure origins.
    secure: config.isProduction || config.cookieSameSite === "none",
    ...(config.cookieDomain ? { domain: config.cookieDomain } : {}),
    maxAge,
  };
}

export function setSessionCookie(res: Response, token: string) {
  res.append(
    "Set-Cookie",
    serializeCookie(config.cookieName, token, {
      ...baseCookie(12 * 60 * 60),
      httpOnly: true,
    }),
  );
}

export function clearSessionCookie(res: Response) {
  res.append(
    "Set-Cookie",
    serializeCookie(config.cookieName, "", {
      ...baseCookie(0),
      httpOnly: true,
    }),
  );
}

export function createCsrfToken() {
  return randomBytes(32).toString("base64url");
}

export function setCsrfCookie(res: Response, token: string) {
  res.append(
    "Set-Cookie",
    serializeCookie(config.csrfCookieName, token, {
      ...baseCookie(12 * 60 * 60),
      httpOnly: false,
    }),
  );
}

export function clearCsrfCookie(res: Response) {
  res.append(
    "Set-Cookie",
    serializeCookie(config.csrfCookieName, "", {
      ...baseCookie(0),
      httpOnly: false,
    }),
  );
}

/**
 * Double-submit CSRF check: the value in the readable cookie must match the
 * X-CSRF-Token header on every mutating request. Combined with the SameSite
 * setting this blocks cross-site form/fetch submissions.
 *
 * When the API is served from a different site than the web app (GitHub Pages),
 * the browser will not expose the API-domain cookie to document.cookie. The
 * session/login response returns the token in JSON, so the client still has it
 * in memory for the X-CSRF-Token header.
 */
export function hasValidCsrf(req: Request): boolean {
  const cookieToken = readCookie(req, config.csrfCookieName);
  const header = req.get("x-csrf-token");
  if (!cookieToken || !header) return false;

  const a = Buffer.from(cookieToken);
  const b = Buffer.from(header);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function isMutation(req: Request): boolean {
  return !["GET", "HEAD", "OPTIONS"].includes(req.method.toUpperCase());
}
