function env(name: string, fallback = ""): string {
  return (Deno.env.get(name) ?? fallback).trim();
}

function list(value: string, fallback: string[]): string[] {
  const items = value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return items.length > 0 ? items : fallback;
}

function positiveInt(value: string, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

type CookieSameSite = "lax" | "strict" | "none";

function cookieSameSite(value: string): CookieSameSite {
  const normalized = value.toLowerCase();
  if (normalized === "lax" || normalized === "strict") return normalized;
  return "none";
}

const supabaseUrl = env("SUPABASE_URL").replace(/\/+$/, "");
const supabaseServiceRoleKey = env("SUPABASE_SERVICE_ROLE_KEY");
const rawJwtSecret = env("JWT_SECRET") || env("SUPABASE_JWT_SECRET");
if (!rawJwtSecret && supabaseUrl) {
  throw new Error("JWT_SECRET or SUPABASE_JWT_SECRET must be configured in production.");
}

export const config = {
  jwtSecret: rawJwtSecret || "dev-only-insecure-secret-change-me-before-production",
  jwtExpiresIn: env("JWT_EXPIRES_IN", "30d"),
  cookieName: env("COOKIE_NAME", "su_session"),
  csrfCookieName: env("CSRF_COOKIE_NAME", "su_csrf"),
  cookieSameSite: cookieSameSite(env("COOKIE_SAME_SITE", "none")),
  cookieDomain: env("COOKIE_DOMAIN") || undefined,
  corsOrigins: Array.from(
    new Set([
      ...list(env("CORS_ORIGINS"), []),
      "https://sports.stepupunity.workers.dev",
      "https://aaqil-cyber999.github.io",
      "http://localhost:5173",
      "http://localhost:5174",
      "http://localhost:4173",
    ]),
  ),
  maxUploadBytes: Math.min(
    positiveInt(env("MAX_UPLOAD_BYTES"), 1 * 1024 * 1024),
    1 * 1024 * 1024,
  ),
  supabase: {
    url: supabaseUrl,
    serviceRoleKey: supabaseServiceRoleKey,
    bucket: env("SUPABASE_STORAGE_BUCKET", "player-photos"),
    configured: Boolean(supabaseUrl && supabaseServiceRoleKey),
  },
};
