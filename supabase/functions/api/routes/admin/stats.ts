import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { db, schema } from "../../lib/db/client.ts";
import type { AppVariables } from "../../lib/requireAdmin.ts";
import {
  rebuildAllPlayerStats,
  recomputeMatchStats,
  recomputePlayerStats,
} from "../../lib/scorecard.ts";
import { fail, recordAudit } from "./shared.ts";

export const statsRouter = new Hono<{ Variables: AppVariables }>();

statsRouter.post("/rebuild", async (c) => {
  const players = await rebuildAllPlayerStats();
  await recordAudit(c, "STATS_REBUILD", "PlayerStatCache", "all", {
    after: { players },
  });
  c.header("Cache-Control", "no-store");
  return c.json({ ok: true, players });
});

statsRouter.post("/matches/:id/recompute", async (c) => {
  const match = await db.query.matches.findFirst({
    where: eq(schema.matches.id, c.req.param("id")),
    columns: { id: true },
  });
  if (!match) return fail(c, 404, "NOT_FOUND", "Match not found.");

  await recomputeMatchStats(match.id);
  return c.json({ ok: true });
});

statsRouter.post("/players/:id/recompute", async (c) => {
  const player = await db.query.players.findFirst({
    where: eq(schema.players.id, c.req.param("id")),
    columns: { id: true },
  });
  if (!player) return fail(c, 404, "NOT_FOUND", "Player not found.");

  await recomputePlayerStats([player.id]);
  return c.json({ ok: true });
});
