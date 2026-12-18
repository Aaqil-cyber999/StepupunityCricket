import { Hono } from "hono";
import { and, asc, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";
import { z } from "zod";
import {
  createMatchInputSchema,
  matchQuerySchema,
  matchStageSchema,
  matchStatusSchema,
  marginTypeSchema,
  reasonSchema,
  resultTypeSchema,
} from "@stepup/shared";
import { db, schema } from "../../lib/db/client.ts";
import { loadMatchNumberMap } from "../../lib/matchNumber.ts";
import type { AppVariables } from "../../lib/requireAdmin.ts";
import {
  applyLiveScorecard,
  applyScorecard,
  clearScorecardFacts,
  recomputeMatchStats,
} from "../../lib/scorecard.ts";
import { fail, invalidInput, recordAudit } from "./shared.ts";

export const matchesRouter = new Hono<{ Variables: AppVariables }>();

const createAdminMatchSchema = createMatchInputSchema.extend({
  tournamentId: z.string().min(1),
  groupId: z.string().min(1).nullable().optional(),
});

const updateMatchSchema = z.object({
  teamAId: z.string().min(1).optional(),
  teamBId: z.string().min(1).optional(),
  stage: matchStageSchema.optional(),
  round: z.number().int().min(1).max(100).nullable().optional(),
  scheduledAt: z.coerce.date().optional(),
  venue: z.string().trim().max(160).nullable().optional(),
  status: matchStatusSchema.optional(),
  reason: reasonSchema.optional(),
  resultType: resultTypeSchema.optional(),
  winnerTeamId: z.string().min(1).nullable().optional(),
  marginType: marginTypeSchema.nullable().optional(),
  marginValue: z.number().int().min(0).nullable().optional(),
  resultNote: z.string().trim().max(500).nullable().optional(),
  draftData: z.unknown().optional(),
  expectedUpdatedAt: z.string().datetime().optional(),
});

function mapMatchRow(match: {
  tournament: { id: string; name: string; slug: string };
  tournamentGroup: { id: string; name: string } | null;
  team_teamAId: { id: string; name: string; shortName: string | null; colorHex: string };
  team_teamBId: { id: string; name: string; shortName: string | null; colorHex: string };
  team_winnerTeamId: { id: string; name: string } | null;
  [key: string]: unknown;
}) {
  const {
    tournamentGroup,
    team_teamAId,
    team_teamBId,
    team_winnerTeamId,
    ...rest
  } = match;
  return {
    ...rest,
    group: tournamentGroup,
    teamA: team_teamAId,
    teamB: team_teamBId,
    winner: team_winnerTeamId,
  };
}

async function loadMatchById(id: string) {
  const row = await db.query.matches.findFirst({
    where: eq(schema.matches.id, id),
    with: {
      tournament: { columns: { id: true, name: true, slug: true } },
      tournamentGroup: { columns: { id: true, name: true } },
      team_teamAId: {
        columns: { id: true, name: true, shortName: true, colorHex: true },
      },
      team_teamBId: {
        columns: { id: true, name: true, shortName: true, colorHex: true },
      },
      team_winnerTeamId: { columns: { id: true, name: true } },
    },
  });
  return row ? mapMatchRow(row) : null;
}

matchesRouter.get("/:id/squads", async (c) => {
  const match = await db.query.matches.findFirst({
    where: eq(schema.matches.id, c.req.param("id")),
    columns: { id: true, tournamentId: true, teamAId: true, teamBId: true },
    with: {
      team_teamAId: { columns: { id: true, name: true, shortName: true } },
      team_teamBId: { columns: { id: true, name: true, shortName: true } },
    },
  });
  if (!match) return fail(c, 404, "NOT_FOUND", "Match not found.");

  const memberships = await db.query.teamMemberships.findMany({
    where: and(
      eq(schema.teamMemberships.tournamentId, match.tournamentId),
      inArray(schema.teamMemberships.teamId, [match.teamAId, match.teamBId]),
      isNull(schema.teamMemberships.leftAt),
    ),
    columns: { teamId: true },
    with: {
      player: {
        columns: {
          id: true,
          firstName: true,
          lastName: true,
          displayName: true,
          playingRole: true,
        },
      },
    },
  });

  const sorted = [...memberships].sort((a, b) => {
    const f = a.player.firstName.localeCompare(b.player.firstName);
    return f !== 0 ? f : a.player.lastName.localeCompare(b.player.lastName);
  });

  const playersFor = (teamId: string) =>
    sorted
      .filter((m) => m.teamId === teamId)
      .map((m) => ({
        id: m.player.id,
        name:
          m.player.displayName?.trim() ||
          [m.player.firstName, m.player.lastName].filter(Boolean).join(" ").trim(),
        role: m.player.playingRole,
      }));

  return c.json({
    teamA: { ...match.team_teamAId, players: playersFor(match.teamAId) },
    teamB: { ...match.team_teamBId, players: playersFor(match.teamBId) },
  });
});

matchesRouter.get("/:id", async (c) => {
  const match = await loadMatchById(c.req.param("id"));
  if (!match) return fail(c, 404, "NOT_FOUND", "Match not found.");
  const matchNumbers = await loadMatchNumberMap([match.tournament.id]);
  return c.json({
    ...match,
    matchNumber: matchNumbers.get(match.id) ?? "M-001",
  });
});

matchesRouter.get("/", async (c) => {
  const query = matchQuerySchema.safeParse({
    tournamentId: c.req.query("tournamentId") || undefined,
    teamId: c.req.query("teamId") || undefined,
    status: c.req.query("status") || undefined,
    stage: c.req.query("stage") || undefined,
    from: c.req.query("from") || undefined,
    to: c.req.query("to") || undefined,
    page: c.req.query("page") || undefined,
    pageSize: c.req.query("pageSize") || undefined,
  });
  if (!query.success) return invalidInput(c, query.error.issues);
  const { tournamentId, teamId, status, stage, from, to, page, pageSize } =
    query.data;

  const conditions = [];
  if (tournamentId) conditions.push(eq(schema.matches.tournamentId, tournamentId));
  if (status) conditions.push(eq(schema.matches.status, status));
  if (stage) conditions.push(eq(schema.matches.stage, stage));
  if (teamId) {
    conditions.push(
      or(eq(schema.matches.teamAId, teamId), eq(schema.matches.teamBId, teamId))!,
    );
  }
  if (from) {
    conditions.push(gte(schema.matches.scheduledAt, from));
  }
  if (to) {
    conditions.push(lte(schema.matches.scheduledAt, to));
  }

  const all = await db.query.matches.findMany({
    where: conditions.length > 0 ? and(...conditions) : undefined,
    orderBy: [asc(schema.matches.scheduledAt)],
    with: {
      tournament: { columns: { id: true, name: true, slug: true } },
      tournamentGroup: { columns: { id: true, name: true } },
      team_teamAId: {
        columns: { id: true, name: true, shortName: true, colorHex: true },
      },
      team_teamBId: {
        columns: { id: true, name: true, shortName: true, colorHex: true },
      },
      team_winnerTeamId: { columns: { id: true, name: true } },
    },
  });

  const total = all.length;
  const pageRows = all.slice((page - 1) * pageSize, page * pageSize);
  const matchNumbers = await loadMatchNumberMap(
    pageRows.map((m) => m.tournament.id),
  );
  const items = pageRows.map((row) => ({
    ...mapMatchRow(row),
    matchNumber: matchNumbers.get(row.id) ?? "M-001",
  }));

  c.header("Cache-Control", "no-store");
  return c.json({ items, page, pageSize, total });
});

matchesRouter.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = createAdminMatchSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);
  const data = input.data;

  if (data.teamAId === data.teamBId) {
    return fail(c, 400, "INVALID_INPUT", "A match needs two different teams.");
  }

  const tournament = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.id, data.tournamentId),
    columns: {
      id: true,
      status: true,
      oversPerInnings: true,
      playersPerSide: true,
    },
  });
  if (!tournament) return fail(c, 404, "NOT_FOUND", "Tournament not found.");
  if (["COMPLETED", "CANCELLED"].includes(tournament.status)) {
    return fail(c, 409, "TOURNAMENT_CLOSED", "This tournament is closed.");
  }

  const teams = await db
    .select({ id: schema.teams.id })
    .from(schema.teams)
    .where(
      and(
        inArray(schema.teams.id, [data.teamAId, data.teamBId]),
        eq(schema.teams.tournamentId, tournament.id),
      ),
    );
  if (teams.length !== 2) {
    return fail(
      c,
      400,
      "INVALID_INPUT",
      "Both teams must belong to the selected tournament.",
    );
  }

  if (data.groupId) {
    const group = await db.query.tournamentGroups.findFirst({
      where: and(
        eq(schema.tournamentGroups.id, data.groupId),
        eq(schema.tournamentGroups.tournamentId, tournament.id),
      ),
      with: {
        groupTeams: {
          where: inArray(schema.groupTeams.teamId, [data.teamAId, data.teamBId]),
          columns: { teamId: true },
        },
      },
    });
    if (!group) {
      return fail(c, 404, "NOT_FOUND", "Group not found in this tournament.");
    }
    if (group.groupTeams.length !== 2) {
      return fail(
        c,
        400,
        "TEAMS_NOT_IN_GROUP",
        "Both teams must belong to the selected group.",
      );
    }
  }

  const id = crypto.randomUUID();
  const now = new Date();
  await db.insert(schema.matches).values({
    id,
    tournamentId: tournament.id,
    groupId: data.groupId ?? null,
    stage: data.stage,
    round: data.round ?? null,
    teamAId: data.teamAId,
    teamBId: data.teamBId,
    scheduledAt:
      data.scheduledAt instanceof Date
        ? data.scheduledAt
        : new Date(String(data.scheduledAt)),
    venue: data.venue || null,
    oversPerInnings: tournament.oversPerInnings,
    playersPerSide: tournament.playersPerSide,
    createdAt: now,
    updatedAt: now,
  });

  const match = await loadMatchById(id);
  await recordAudit(c, "MATCH_CREATE", "Match", id, { after: match });
  return c.json(match, 201);
});

matchesRouter.patch("/:id", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = updateMatchSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);

  const existing = await db.query.matches.findFirst({
    where: eq(schema.matches.id, c.req.param("id")),
  });
  if (!existing) return fail(c, 404, "NOT_FOUND", "Match not found.");

  const { reason, expectedUpdatedAt, ...changes } = input.data;

  if (expectedUpdatedAt) {
    const expectedMs = new Date(expectedUpdatedAt).getTime();
    const actualMs = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
    if (actualMs > expectedMs + 1000) {
      return fail(
        c,
        409,
        "VERSION_CONFLICT",
        "Another admin updated this match. Reload the latest scorecard or overwrite.",
      );
    }
  }

  const clearsLiveDraft =
    changes.draftData === null &&
    changes.status === undefined &&
    ["SCHEDULED", "LIVE"].includes(existing.status);

  const completesNow =
    changes.status === "COMPLETED" || existing.status === "COMPLETED";
  const draftHasInnings =
    Boolean(changes.draftData) &&
    typeof changes.draftData === "object" &&
    Array.isArray((changes.draftData as { innings?: unknown }).innings) &&
    (changes.draftData as { innings: unknown[] }).innings.length > 0;
  const startsLive =
    draftHasInnings &&
    !completesNow &&
    changes.status === undefined &&
    existing.status === "SCHEDULED";

  if (
    changes.status === "COMPLETED" &&
    !changes.resultType &&
    !existing.resultType
  ) {
    return fail(
      c,
      400,
      "RESULT_REQUIRED",
      "Complete the scorecard to finish this match, or record a result first.",
    );
  }

  if (
    changes.winnerTeamId &&
    ![existing.teamAId, existing.teamBId].includes(changes.winnerTeamId)
  ) {
    return fail(
      c,
      400,
      "INVALID_INPUT",
      "The winner must be one of the two teams.",
    );
  }

  const updateSet: Record<string, unknown> = {
    updatedAt: new Date(),
  };
  if (changes.teamAId !== undefined || changes.teamBId !== undefined) {
    if (existing.status !== "SCHEDULED") {
      return fail(
        c,
        409,
        "MATCH_STARTED",
        "Teams can only be changed before the match starts.",
      );
    }
    const nextTeamAId = changes.teamAId ?? existing.teamAId;
    const nextTeamBId = changes.teamBId ?? existing.teamBId;
    if (nextTeamAId === nextTeamBId) {
      return fail(c, 400, "SAME_TEAM", "Team A and Team B must be different.");
    }
    const validTeams = await db
      .select({ id: schema.teams.id })
      .from(schema.teams)
      .where(
        and(
          eq(schema.teams.tournamentId, existing.tournamentId),
          inArray(schema.teams.id, [nextTeamAId, nextTeamBId]),
        ),
      );
    if (validTeams.length !== 2) {
      return fail(
        c,
        400,
        "INVALID_TEAMS",
        "Both teams must belong to this tournament.",
      );
    }
    updateSet.teamAId = nextTeamAId;
    updateSet.teamBId = nextTeamBId;
  }
  if (changes.stage !== undefined) updateSet.stage = changes.stage;
  if (changes.round !== undefined) updateSet.round = changes.round ?? null;
  if (changes.scheduledAt !== undefined) {
    updateSet.scheduledAt =
      changes.scheduledAt instanceof Date
        ? changes.scheduledAt
        : new Date(String(changes.scheduledAt));
  }
  if (changes.venue !== undefined) updateSet.venue = changes.venue || null;
  if (clearsLiveDraft) updateSet.status = "SCHEDULED";
  else if (startsLive) updateSet.status = "LIVE";
  else if (changes.status !== undefined) updateSet.status = changes.status;

  if (changes.resultType !== undefined) updateSet.resultType = changes.resultType;
  if (changes.winnerTeamId !== undefined) updateSet.winnerTeamId = changes.winnerTeamId;
  if (changes.marginType !== undefined) updateSet.marginType = changes.marginType;
  if (changes.marginValue !== undefined) updateSet.marginValue = changes.marginValue;
  if (changes.resultNote !== undefined) {
    updateSet.resultNote = changes.resultNote || null;
  }
  if (changes.draftData !== undefined) {
    if (changes.draftData === null && clearsLiveDraft) {
      updateSet.draftData = null;
    } else if (changes.draftData !== null) {
      updateSet.draftData = changes.draftData;
    }
  }

  await db
    .update(schema.matches)
    .set(updateSet as Partial<typeof schema.matches.$inferInsert>)
    .where(eq(schema.matches.id, existing.id));

  if (changes.draftData && completesNow) {
    await applyScorecard(existing.id, changes.draftData, c.get("admin")?.id);
  } else if (changes.draftData) {
    await applyLiveScorecard(existing.id, changes.draftData);
  } else if (clearsLiveDraft) {
    await clearScorecardFacts(existing.id);
  } else if (changes.status === "LIVE" && existing.draftData) {
    const [bat, bowl] = await Promise.all([
      db
        .select({ id: schema.battingEntries.id })
        .from(schema.battingEntries)
        .where(eq(schema.battingEntries.matchId, existing.id))
        .limit(1),
      db
        .select({ id: schema.bowlingEntries.id })
        .from(schema.bowlingEntries)
        .where(eq(schema.bowlingEntries.matchId, existing.id))
        .limit(1),
    ]);
    if (bat.length === 0 && bowl.length === 0) {
      await applyLiveScorecard(existing.id, existing.draftData);
    }
  } else if (
    existing.status === "COMPLETED" ||
    changes.status !== undefined ||
    changes.resultType !== undefined ||
    changes.winnerTeamId !== undefined
  ) {
    await recomputeMatchStats(existing.id);
  }

  const fresh = await loadMatchById(existing.id);
  await recordAudit(c, "MATCH_UPDATE", "Match", existing.id, {
    reason,
    before: existing,
    after: fresh,
  });
  return c.json(fresh);
});

matchesRouter.delete("/:id", async (c) => {
  const match = await db.query.matches.findFirst({
    where: eq(schema.matches.id, c.req.param("id")),
    with: {
      innings: { columns: { id: true } },
      matchRevisions: { columns: { id: true } },
    },
  });
  if (!match) return fail(c, 404, "NOT_FOUND", "Match not found.");
  if (match.innings.length > 0 || match.matchRevisions.length > 0) {
    return fail(
      c,
      409,
      "MATCH_IN_USE",
      "A match with scorecard data cannot be deleted.",
    );
  }

  await db.delete(schema.matches).where(eq(schema.matches.id, match.id));
  await recordAudit(c, "MATCH_DELETE", "Match", match.id, { before: match });
  return c.json({ ok: true });
});
