// Loads the repository-level .env from any entry point / working directory.
import "./loadEnv.js";

const isProduction = process.env.NODE_ENV === "production";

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
};
