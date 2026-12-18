import { Hono } from "hono";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "../lib/db/client.ts";
import { requireAdmin, type AppVariables } from "../lib/requireAdmin.ts";
import { tournamentsRouter } from "./admin/tournaments.ts";
import { playersRouter } from "./admin/players.ts";
import { teamsRouter } from "./admin/teams.ts";
import { groupsRouter } from "./admin/groups.ts";
import { matchesRouter } from "./admin/matches.ts";
import { statsRouter } from "./admin/stats.ts";
import { settingsRouter } from "./admin/settings.ts";
import { adminUploadsRouter } from "./admin/uploads.ts";
import { applicationsRouter } from "./admin/applications.ts";
import { usersRouter } from "./admin/users.ts";
import { teamAccountsRouter } from "./admin/teamAccounts.ts";
import { customFixtureRouter } from "./admin/customFixture.ts";

export const adminRouter = new Hono<{ Variables: AppVariables }>();

adminRouter.use("*", requireAdmin);

adminRouter.route("/uploads", adminUploadsRouter);

adminRouter.get("/summary", async (c) => {
  const [
    tournaments,
    teams,
    players,
    matches,
    liveMatches,
    completedMatches,
    pendingApplications,
    pendingTeamApplications,
  ] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(schema.tournaments),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.teams),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.players)
      .where(eq(schema.players.isActive, true)),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.matches),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.matches)
      .where(eq(schema.matches.status, "LIVE")),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.matches)
      .where(eq(schema.matches.status, "COMPLETED")),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.playerApplications)
      .where(eq(schema.playerApplications.status, "PENDING")),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.teamApplications)
      .where(eq(schema.teamApplications.status, "PENDING")),
  ]);

  c.header("Cache-Control", "no-store");
  return c.json({
    tournaments: Number(tournaments[0]?.count ?? 0),
    teams: Number(teams[0]?.count ?? 0),
    players: Number(players[0]?.count ?? 0),
    matches: Number(matches[0]?.count ?? 0),
    liveMatches: Number(liveMatches[0]?.count ?? 0),
    completedMatches: Number(completedMatches[0]?.count ?? 0),
    pendingApplications: Number(pendingApplications[0]?.count ?? 0),
    pendingTeamApplications: Number(pendingTeamApplications[0]?.count ?? 0),
  });
});

adminRouter.route("/tournaments", tournamentsRouter);
adminRouter.route("/players", playersRouter);
adminRouter.route("/player-applications", applicationsRouter);
adminRouter.route("/teams", teamsRouter);
adminRouter.route("/groups", groupsRouter);
adminRouter.route("/matches", matchesRouter);
adminRouter.route("/stats", statsRouter);
adminRouter.route("/settings", settingsRouter);
adminRouter.route("/users", usersRouter);
adminRouter.route("/team-accounts", teamAccountsRouter);
adminRouter.route("/custom-fixture", customFixtureRouter);
