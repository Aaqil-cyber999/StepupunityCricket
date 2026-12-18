import { Hono } from "hono";
import { cors } from "hono/cors";
import { config } from "./lib/config.ts";
import { publicRouter } from "./routes/public.ts";
import { authRouter } from "./routes/auth.ts";
import { publicUploadsRouter } from "./routes/uploads.ts";
import { publicApplicationsRouter } from "./routes/applications.ts";
import { publicTournamentsRouter } from "./routes/tournaments.ts";
import { adminRouter } from "./routes/admin.ts";
import { teamPortalRouter } from "./routes/teamPortal.ts";

const app = new Hono();

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

const RATE_LIMIT_BUCKETS = new Map<string, RateLimitBucket>();
const MAX_RATE_LIMIT_BUCKETS = 2000;

function getClientIp(headers: Headers): string {
  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  return "unknown";
}

function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = RATE_LIMIT_BUCKETS.get(key);
  if (!existing || existing.resetAt <= now) {
    if (RATE_LIMIT_BUCKETS.size >= MAX_RATE_LIMIT_BUCKETS) {
      for (const [entryKey, bucket] of RATE_LIMIT_BUCKETS) {
        if (bucket.resetAt <= now) {
          RATE_LIMIT_BUCKETS.delete(entryKey);
        }
        if (RATE_LIMIT_BUCKETS.size < MAX_RATE_LIMIT_BUCKETS) break;
      }
      if (RATE_LIMIT_BUCKETS.size >= MAX_RATE_LIMIT_BUCKETS) {
        const firstKey = RATE_LIMIT_BUCKETS.keys().next().value;
        if (firstKey !== undefined) RATE_LIMIT_BUCKETS.delete(firstKey);
      }
    }
    RATE_LIMIT_BUCKETS.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: Math.ceil(windowMs / 1000) };
  }

  existing.count += 1;
  const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  return { allowed: existing.count <= limit, retryAfterSec };
}

app.use("*", async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
  c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
});

app.use("*", async (c, next) => {
  const method = c.req.method.toUpperCase();
  if (method === "OPTIONS" || method === "GET" || method === "HEAD") {
    return next();
  }

  const path = c.req.path;
  const ip = getClientIp(c.req.raw.headers);

  let rule: { scope: string; limit: number; windowMs: number } | null = null;
  if (/^\/(?:api\/)?v1\/(?:auth|team-portal)\/login$/.test(path)) {
    rule = { scope: "auth-login", limit: 15, windowMs: 15 * 60 * 1000 };
  } else if (/^\/(?:api\/)?v1\/(?:auth|team-portal)\//.test(path)) {
    rule = { scope: "auth-write", limit: 30, windowMs: 15 * 60 * 1000 };
  } else if (/^\/(?:api\/)?v1\/(?:player-applications|uploads(?:\/.*)?)$/.test(path)) {
    rule = { scope: "public-submit", limit: 20, windowMs: 10 * 60 * 1000 };
  } else if (/^\/(?:api\/)?v1\/tournaments\/[^/]+\/register-team$/.test(path)) {
    rule = { scope: "public-register", limit: 15, windowMs: 10 * 60 * 1000 };
  }

  if (rule) {
    const result = checkRateLimit(
      `${rule.scope}:${ip}`,
      rule.limit,
      rule.windowMs,
    );
    if (!result.allowed) {
      c.header("Retry-After", String(result.retryAfterSec));
      return c.json(
        {
          error: "RATE_LIMITED",
          message: "Too many requests. Please wait and try again.",
        },
        429,
      );
    }
  }

  return next();
});

app.use(
  "*",
  cors({
    origin: (origin) => {
      if (!origin) return "";
      return config.corsOrigins.includes(origin) ? origin : "";
    },
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "X-CSRF-Token", "Authorization", "X-Team-Edit-Token", "X-Team-Token"],
  }),
);

function mountV1(prefix: string) {
  app.route(prefix, publicRouter);
  app.route(`${prefix}/auth`, authRouter);
  app.route(`${prefix}/uploads`, publicUploadsRouter);
  app.route(`${prefix}/player-applications`, publicApplicationsRouter);
  app.route(`${prefix}/tournaments`, publicTournamentsRouter);
  app.route(`${prefix}/team-portal`, teamPortalRouter);
  app.route(`${prefix}/admin`, adminRouter);
}

app.get("/health", (c) => c.json({ ok: true }));
app.get("/api/health", (c) => c.json({ ok: true }));

// Supabase Edge Functions receive /api/... when named "api".
// Mounting both /api/v1 and /v1 works whether VITE_API_BASE_URL ends in /api/v1 or /v1.
mountV1("/api/v1");
mountV1("/v1");

app.notFound((c) =>
  c.json(
    {
      error: "NOT_FOUND",
      message: "The requested API endpoint does not exist.",
    },
    404,
  ),
);

app.onError((error, c) => {
  console.error("[edge-api]", error);
  const message = error instanceof Error ? error.message : "Unknown error";

  if (
    message.includes("CONNECT_TIMEOUT") ||
    message.includes("ECONNREFUSED") ||
    message.includes("database")
  ) {
    return c.json(
      {
        error: "DATABASE_UNAVAILABLE",
        message: "The database is not reachable right now.",
      },
      503,
    );
  }

  return c.json(
    {
      error: "INTERNAL_ERROR",
      message: "Something went wrong. Please try again.",
    },
    500,
  );
});

Deno.serve(app.fetch);
