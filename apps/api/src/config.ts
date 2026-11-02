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

const supabaseUrl = (process.env.SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
const supabaseServiceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();

export const config = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  isProduction,
  port: Number(process.env.PORT ?? 4000),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "12h",
  cookieName: process.env.COOKIE_NAME ?? "su_session",
  csrfCookieName: process.env.CSRF_COOKIE_NAME ?? "su_csrf",
  corsOrigins: list(process.env.CORS_ORIGINS, [
    "http://localhost:5173",
    "http://localhost:4173",
  ]),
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
