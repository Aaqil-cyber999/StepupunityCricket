// Loads the repository-level .env from any entry point / working directory.
import "./loadEnv.js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const isProduction = process.env.NODE_ENV === "production";

// apps/api/src/config.ts -> apps/api
const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const jwtSecret =
  process.env.JWT_SECRET ??
  (isProduction ? "" : "dev-only-insecure-secret-change-me-before-production");

if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error(
    "JWT_SECRET must be set to a random string of at least 32 characters.",
  );
}

function list(value: string | undefined, fallback: string[]): string[] {
  const items = (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return items.length > 0 ? items : fallback;
}

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

type CookieSameSite = "lax" | "strict" | "none";

function cookieSameSite(value: string | undefined): CookieSameSite {
  const normalized = (value ?? "").trim().toLowerCase();
  return normalized === "none" || normalized === "strict" ? normalized : "lax";
}

const supabaseUrl = (process.env.SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
const supabaseServiceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();

const corsOrigins = list(
  process.env.CORS_ORIGINS,
  isProduction
    ? []
    : [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:4173",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
      ],
);

if (isProduction && corsOrigins.length === 0) {
  throw new Error(
    "CORS_ORIGINS must list the public web origin(s), for example https://aaqil-cyber999.github.io.",
  );
}

export const config = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  isProduction,
  port: Number(process.env.PORT ?? 4000),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "12h",
  cookieName: process.env.COOKIE_NAME ?? "su_session",
  csrfCookieName: process.env.CSRF_COOKIE_NAME ?? "su_csrf",
  /**
   * GitHub Pages serves the web app from a different site than the API host.
   * Set COOKIE_SAME_SITE=none (with HTTPS) for that cross-site admin session.
   * Keep lax when the web app and API share a site (for example a custom
   * domain with the API on /api or api.example.com).
   */
  cookieSameSite: cookieSameSite(process.env.COOKIE_SAME_SITE),
  /** Optional cookie domain, e.g. .example.com, for a custom-domain setup. */
  cookieDomain: process.env.COOKIE_DOMAIN?.trim() || undefined,
  corsOrigins,
  /** Absolute directory used when Supabase Storage is not configured. */
  uploadDir: path.resolve(apiRoot, process.env.UPLOAD_DIR?.trim() || "uploads"),
  /** Hard limit for a single uploaded photo (5 MB by default). */
  maxUploadBytes: positiveInt(process.env.MAX_UPLOAD_BYTES, 5 * 1024 * 1024),
  supabase: {
    url: supabaseUrl,
    serviceRoleKey: supabaseServiceRoleKey,
    bucket: (process.env.SUPABASE_STORAGE_BUCKET ?? "player-photos").trim(),
    configured: Boolean(supabaseUrl && supabaseServiceRoleKey),
  },
};
