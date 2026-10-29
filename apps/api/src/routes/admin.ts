import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { tournamentsRouter } from "./admin/tournaments.js";
import { playersRouter } from "./admin/players.js";
import { teamsRouter } from "./admin/teams.js";
import { groupsRouter } from "./admin/groups.js";
import { matchesRouter } from "./admin/matches.js";
import { settingsRouter } from "./admin/settings.js";

export const adminRouter = Router();

// Every route below this line requires a valid, active admin session.
adminRouter.use(requireAdmin);

/**
 * Small, read-only overview used by the admin dashboard. Keeping it behind
 * requireAdmin proves the dashboard does not expose data when the session is
 * missing or revoked.
 */
adminRouter.get("/summary", async (_req, res, next) => {
  try {
    const [tournaments, teams, players, matches, liveMatches, completedMatches] =
      await Promise.all([
        prisma.tournament.count(),
        prisma.team.count(),
        prisma.player.count({ where: { isActive: true } }),
        prisma.match.count(),
        prisma.match.count({ where: { status: "LIVE" } }),
        prisma.match.count({ where: { status: "COMPLETED" } }),
      ]);

    res.set("Cache-Control", "no-store");
    return res.json({
      tournaments,
      teams,
      players,
      matches,
      liveMatches,
      completedMatches,
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.use("/tournaments", tournamentsRouter);
adminRouter.use("/players", playersRouter);
adminRouter.use("/teams", teamsRouter);
adminRouter.use("/groups", groupsRouter);
adminRouter.use("/matches", matchesRouter);
adminRouter.use("/settings", settingsRouter);
