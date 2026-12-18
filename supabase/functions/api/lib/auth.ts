import type { Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { SignJWT, jwtVerify } from "jose";
import { argon2id, argon2Verify } from "hash-wasm";
import type { UserRole } from "@stepup/shared";
import { config } from "./config.ts";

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

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return argon2id({
    password,
    salt,
    parallelism: 1,
    iterations: 2,
    memorySize: 19456,
    hashLength: 32,
    outputType: "encoded",
  });
}

export async function verifyPassword(
  hash: string,
  password: string,
): Promise<boolean> {
  try {
    return await argon2Verify({ password, hash });
  } catch {
    return false;
  }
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

function sameSiteAttr(): "Lax" | "Strict" | "None" {
  if (config.cookieSameSite === "lax") return "Lax";
  if (config.cookieSameSite === "strict") return "Strict";
  return "None";
}

function cookieOptions(maxAge: number, httpOnly: boolean) {
  const sameSite = sameSiteAttr();
  return {
    path: "/",
    sameSite,
    secure: sameSite === "None" || Boolean(Deno.env.get("SUPABASE_URL")),
    httpOnly,
    maxAge,
    ...(config.cookieDomain ? { domain: config.cookieDomain } : {}),
  };
}

export function setSessionCookie(c: Context, token: string) {
  setCookie(c, config.cookieName, token, cookieOptions(12 * 60 * 60, true));
}

export function clearSessionCookie(c: Context) {
  setCookie(c, config.cookieName, "", cookieOptions(0, true));
}

export function createCsrfToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function setCsrfCookie(c: Context, token: string) {
  setCookie(c, config.csrfCookieName, token, cookieOptions(12 * 60 * 60, false));
}

export function clearCsrfCookie(c: Context) {
  setCookie(c, config.csrfCookieName, "", cookieOptions(0, false));
}

export function readSessionCookie(c: Context): string | undefined {
  return getCookie(c, config.cookieName);
}

export function readBearerToken(c: Context): string | undefined {
  const authHeader = c.req.header("authorization");
  if (!authHeader) return undefined;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || undefined;
}

export function readAuthToken(c: Context): { token: string; viaBearer: boolean } | null {
  const bearer = readBearerToken(c);
  if (bearer) return { token: bearer, viaBearer: true };
  const cookie = readSessionCookie(c);
  if (cookie) return { token: cookie, viaBearer: false };
  return null;
}

export function readCsrfCookie(c: Context): string | undefined {
  return getCookie(c, config.csrfCookieName);
}

export function hasValidCsrf(c: Context): boolean {
  const cookieToken = readCsrfCookie(c);
  const header = c.req.header("x-csrf-token");
  if (!cookieToken || !header || cookieToken.length !== header.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < cookieToken.length; i++) {
    diff |= cookieToken.charCodeAt(i) ^ header.charCodeAt(i);
  }
  return diff === 0;
}

export interface TeamSessionClaims {
  sub: string;
  teamId: string;
  username: string;
}

export async function createTeamSessionToken(account: {
  id: string;
  teamId: string;
  username: string;
}): Promise<string> {
  return new SignJWT({
    type: "TEAM",
    teamId: account.teamId,
    username: account.username,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(account.id)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
}

export async function verifyTeamSessionToken(
  token: string,
): Promise<TeamSessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
    });
    if (
      payload.type !== "TEAM" ||
      typeof payload.sub !== "string" ||
      typeof payload.teamId !== "string" ||
      typeof payload.username !== "string"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      teamId: payload.teamId,
      username: payload.username,
    };
  } catch {
    return null;
  }
}
