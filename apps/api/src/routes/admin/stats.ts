import { Router } from "express";
import { prisma } from "../../lib/prisma.js";
import {
  rebuildAllPlayerStats,
  recomputeMatchStats,
  recomputePlayerStats,
} from "../../lib/scorecard.js";
import { fail, recordAudit } from "./shared.js";

export const statsRouter = Router();

/**
 * POST /api/v1/admin/stats/rebuild
 * Rebuilds every derived PlayerStatCache row from the fact tables. The cache is
 * disposable, so this is always safe to run and is the recovery path when a
 * scorecard was imported or corrected outside the normal PATCH flow.
 */
statsRouter.post("/rebuild", async (req, res, next) => {
  try {
    const players = await rebuildAllPlayerStats();
    await recordAudit(req, "STATS_REBUILD", "PlayerStatCache", "all", {
      after: { players },
    });
    res.set("Cache-Control", "no-store");
    return res.json({ ok: true, players });
  } catch (error) {
    next(error);
  }
});

/** POST /api/v1/admin/stats/matches/:id/recompute */
statsRouter.post("/matches/:id/recompute", async (req, res, next) => {
  try {
    const match = await prisma.match.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });
    if (!match) return fail(res, 404, "NOT_FOUND", "Match not found.");

    await recomputeMatchStats(match.id);
    return res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

/** POST /api/v1/admin/stats/players/:id/recompute */
statsRouter.post("/players/:id/recompute", async (req, res, next) => {
  try {
    const player = await prisma.player.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    });
    if (!player) return fail(res, 404, "NOT_FOUND", "Player not found.");

    await recomputePlayerStats([player.id]);
    return res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
