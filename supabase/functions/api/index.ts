import { Hono } from "hono";
import { cors } from "hono/cors";
import { config } from "./lib/config.ts";
import { publicRouter } from "./routes/public.ts";
import { authRouter } from "./routes/auth.ts";
import { publicUploadsRouter } from "./routes/uploads.ts";
import { publicApplicationsRouter } from "./routes/applications.ts";
import { publicTournamentsRouter } from "./routes/tournaments.ts";
import { adminRouter } from "./routes/admin.ts";

const app = new Hono();

app.use(
  "*",
  cors({
    origin: (origin) => {
      if (!origin) return "";
      return config.corsOrigins.includes(origin) ? origin : "";
    },
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "X-CSRF-Token", "Authorization"],
  }),
);

function mountV1(prefix: string) {
  app.route(prefix, publicRouter);
  app.route(`${prefix}/auth`, authRouter);
  app.route(`${prefix}/uploads`, publicUploadsRouter);
  app.route(`${prefix}/player-applications`, publicApplicationsRouter);
  app.route(`${prefix}/tournaments`, publicTournamentsRouter);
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
