import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import cors from "cors";
import helmet from "helmet";
import { config } from "./config.js";
import { authRouter } from "./routes/auth.js";
import { adminRouter } from "./routes/admin.js";
import { publicRouter } from "./routes/public.js";
import { publicUploadsRouter } from "./routes/uploads.js";
import { publicTournamentsRouter } from "./routes/tournaments.js";
import { publicApplicationsRouter } from "./routes/applications.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // The API serves player photos that the GitHub Pages app embeds from another
  // origin, so allow cross-origin resource embedding.
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin requests (Vite proxy / production host) have no Origin.
        if (!origin || config.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        if (
          !config.isProduction &&
          /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/.test(
            origin,
          )
        ) {
          return callback(null, true);
        }
        return callback(new Error("Origin not allowed by CORS"));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "256kb" }));

  // Locally stored photos (used when Supabase Storage is not configured).
  app.use(
    "/uploads",
    express.static(config.uploadDir, {
      dotfiles: "deny",
      fallthrough: false,
      index: false,
      immutable: true,
      maxAge: "365d",
      setHeaders(res) {
        res.setHeader("X-Content-Type-Options", "nosniff");
      },
    }),
  );

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/api/v1", publicRouter);
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/uploads", publicUploadsRouter);
  app.use("/api/v1/player-applications", publicApplicationsRouter);
  app.use("/api/v1/tournaments", publicTournamentsRouter);
  app.use("/api/v1/admin", adminRouter);

  app.use("/api", (_req, res) => {
    res.status(404).json({
      error: "NOT_FOUND",
      message: "The requested API endpoint does not exist.",
    });
  });

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = error instanceof Error ? error.message : "Unknown error";

    if (config.nodeEnv !== "production") {
      console.error("[api]", error);
    }

    // Malformed JSON body (body-parser marks these as entity.parse.failed).
    if (
      typeof error === "object" &&
      error !== null &&
      "type" in error &&
      (error as { type?: string }).type === "entity.parse.failed"
    ) {
      return res.status(400).json({
        error: "INVALID_JSON",
        message: "The request body is not valid JSON.",
      });
    }

    // Prisma cannot reach the database.
    if (
      message.includes("P1001") ||
      message.includes("Can't reach database") ||
      message.includes("P1000")
    ) {
      return res.status(503).json({
        error: "DATABASE_UNAVAILABLE",
        message: "The database is not reachable right now.",
      });
    }

    // CORS rejection.
    if (message === "Origin not allowed by CORS") {
      return res.status(403).json({
        error: "ORIGIN_NOT_ALLOWED",
        message: "This origin is not allowed to call the API.",
      });
    }

    return res.status(500).json({
      error: "INTERNAL_ERROR",
      message: "Something went wrong. Please try again.",
    });
  });

  return app;
}

const app = createApp();
const server = app.listen(config.port, () => {
  console.log(
    `[api] listening on http://localhost:${config.port} (${config.nodeEnv})`,
  );
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
