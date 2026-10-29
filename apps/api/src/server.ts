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

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin requests (Vite proxy / production host) have no Origin.
        if (!origin || config.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error("Origin not allowed by CORS"));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "256kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/api/v1/auth", authRouter);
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
