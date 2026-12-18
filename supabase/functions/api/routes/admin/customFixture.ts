import { Hono } from "hono";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "../../lib/db/client.ts";
import { ensureCustomFixtureTables } from "../../lib/customFixtureTable.ts";
import {
  createCustomRoundMatch,
  customMatchSlotTime,
  loadCustomFixtureState,
} from "../../lib/customFixture.ts";
import type { AppVariables } from "../../lib/requireAdmin.ts";
import { fail, invalidInput, recordAudit } from "./shared.ts";

export const customFixtureRouter = new Hono<{ Variables: AppVariables }>();

const modeSchema = z.object({
  fixtureMode: z.enum(["KNOCKOUT", "CUSTOM"]),
});

const groupSlotSchema = z.object({
  groupCode: z.enum(["A", "B", "C"]),
  slots: z.tuple([z.string().min(1), z.string().min(1), z.string().min(1)]),
});

const round1Schema = z.object({
  groups: z.array(groupSlotSchema).length(3),
});

const round2Schema = z.object({
  groups: z.array(groupSlotSchema).length(2),
});

const unlockSchema = z.object({
  unlocked: z.boolean(),
});

const superOverSchema = z.object({
  teamAId: z.string().min(1),
  teamBId: z.string().min(1),
  venue: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(240).optional(),
});

customFixtureRouter.use("*", async (_c, next) => {
  await ensureCustomFixtureTables();
  await next();
});

async function ensureConfigRow(tournamentId: string) {
  const [existing] = await db
    .select()
    .from(schema.customFixtureConfigs)
    .where(eq(schema.customFixtureConfigs.tournamentId, tournamentId))
    .limit(1);
  if (existing) return existing;

  const now = new Date();
  const [created] = await db
    .insert(schema.customFixtureConfigs)
    .values({
      id: crypto.randomUUID(),
      tournamentId,
      fixtureMode: "KNOCKOUT",
      round2Unlocked: false,
      round3Confirmed: false,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return created;
}

customFixtureRouter.get("/:tournamentId", async (c) => {
  const tournamentId = c.req.param("tournamentId");
  const state = await loadCustomFixtureState(tournamentId, { syncRound3: true });
  if (!state) return fail(c, 404, "NOT_FOUND", "Tournament not found.");
  c.header("Cache-Control", "no-store");
  return c.json(state);
});

customFixtureRouter.patch("/:tournamentId/mode", async (c) => {
  const tournamentId = c.req.param("tournamentId");
  const body = await c.req.json().catch(() => null);
  const parsed = modeSchema.safeParse(body);
  if (!parsed.success) return invalidInput(c, parsed.error.issues);

  const tournament = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.id, tournamentId),
    columns: { id: true },
  });
  if (!tournament) return fail(c, 404, "NOT_FOUND", "Tournament not found.");

  const cfg = await ensureConfigRow(tournamentId);
  await db
    .update(schema.customFixtureConfigs)
    .set({
      fixtureMode: parsed.data.fixtureMode,
      updatedAt: new Date(),
    })
    .where(eq(schema.customFixtureConfigs.id, cfg.id));

  await recordAudit(c, "CUSTOM_FIXTURE_MODE", "Tournament", tournamentId, {
    after: { fixtureMode: parsed.data.fixtureMode },
  });

  const state = await loadCustomFixtureState(tournamentId);
  return c.json(state);
});

customFixtureRouter.post("/:tournamentId/round1", async (c) => {
  const tournamentId = c.req.param("tournamentId");
  const body = await c.req.json().catch(() => null);
  const parsed = round1Schema.safeParse(body);
  if (!parsed.success) return invalidInput(c, parsed.error.issues);

  const codes = parsed.data.groups.map((g) => g.groupCode);
  if (new Set(codes).size !== 3 || !codes.includes("A") || !codes.includes("B") || !codes.includes("C")) {
    return fail(c, 400, "INVALID_GROUPS", "Round 1 requires Groups A, B, and C.");
  }

  const allTeamIds = parsed.data.groups.flatMap((g) => g.slots);
  if (new Set(allTeamIds).size !== 9) {
    return fail(
      c,
      400,
      "DUPLICATE_TEAM",
      "Each of the 9 positions in Round 1 must be a different team.",
    );
  }

  const tournament = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.id, tournamentId),
    columns: {
      id: true,
      venue: true,
      startDate: true,
      oversPerInnings: true,
      playersPerSide: true,
    },
  });
  if (!tournament) return fail(c, 404, "NOT_FOUND", "Tournament not found.");

  const validTeams = await db
    .select({ id: schema.teams.id })
    .from(schema.teams)
    .where(
      and(
        eq(schema.teams.tournamentId, tournamentId),
        inArray(schema.teams.id, allTeamIds),
      ),
    );
  if (validTeams.length !== 9) {
    return fail(c, 400, "INVALID_TEAMS", "All selected teams must belong to this tournament.");
  }

  const current = await loadCustomFixtureState(tournamentId, { syncRound3: false });
  if (current?.round1.hasStartedMatches) {
    return fail(
      c,
      409,
      "MATCHES_STARTED",
      "Round 1 groups cannot be replaced after Round 1 matches have started.",
    );
  }

  const cfg = await ensureConfigRow(tournamentId);
  await db
    .update(schema.customFixtureConfigs)
    .set({ fixtureMode: "CUSTOM", updatedAt: new Date() })
    .where(eq(schema.customFixtureConfigs.id, cfg.id));

  // Clear existing UPCOMING Round 1 matches & groups before regenerating 9 matches.
  const oldR1 = await db
    .select({ matchId: schema.customFixtureMatches.matchId })
    .from(schema.customFixtureMatches)
    .where(
      and(
        eq(schema.customFixtureMatches.tournamentId, tournamentId),
        eq(schema.customFixtureMatches.roundNumber, 1),
      ),
    );
  if (oldR1.length > 0) {
    await db
      .delete(schema.matches)
      .where(inArray(schema.matches.id, oldR1.map((r) => r.matchId)));
  }
  await db
    .delete(schema.customFixtureGroups)
    .where(
      and(
        eq(schema.customFixtureGroups.tournamentId, tournamentId),
        eq(schema.customFixtureGroups.roundNumber, 1),
      ),
    );

  const now = new Date();
  const r1PairingsByGroup: Array<{
    code: "A" | "B" | "C";
    pairings: Array<{ code: string; title: string; a: string; b: string }>;
  }> = [];
  for (const code of ["A", "B", "C"] as const) {
    const group = parsed.data.groups.find((g) => g.groupCode === code)!;
    const [t1, t2, t3] = group.slots;

    await db.insert(schema.customFixtureGroups).values({
      id: crypto.randomUUID(),
      tournamentId,
      roundNumber: 1,
      groupCode: code,
      slot1TeamId: t1,
      slot2TeamId: t2,
      slot3TeamId: t3,
      createdAt: now,
      updatedAt: now,
    });

    r1PairingsByGroup.push({
      code,
      pairings: [
        { code: `R1-${code}-1`, title: `Group ${code} · ${code}1 vs ${code}2`, a: t1, b: t2 },
        { code: `R1-${code}-2`, title: `Group ${code} · ${code}3 vs ${code}1`, a: t3, b: t1 },
        { code: `R1-${code}-3`, title: `Group ${code} · ${code}2 vs ${code}3`, a: t2, b: t3 },
      ],
    });
  }

  // Interleave across Groups A, B, C so M-001=A1, M-002=B1, M-003=C1, M-004=A2...
  let offset = 0;
  for (let roundIdx = 0; roundIdx < 3; roundIdx += 1) {
    for (const entry of r1PairingsByGroup) {
      const pair = entry.pairings[roundIdx]!;
      offset += 1;
      await createCustomRoundMatch({
        tournamentId,
        roundNumber: 1,
        groupCode: entry.code,
        matchCode: pair.code,
        title: pair.title,
        stage: "LEAGUE",
        teamAId: pair.a,
        teamBId: pair.b,
        oversPerInnings: tournament.oversPerInnings,
        playersPerSide: tournament.playersPerSide,
        venue: tournament.venue,
        scheduledAt: customMatchSlotTime(tournament.startDate, offset - 1),
      });
    }
  }

  await recordAudit(c, "CUSTOM_FIXTURE_R1_SAVE", "Tournament", tournamentId, {
    after: { groups: parsed.data.groups },
  });

  const state = await loadCustomFixtureState(tournamentId);
  return c.json(state);
});

customFixtureRouter.patch("/:tournamentId/round2/unlock", async (c) => {
  const tournamentId = c.req.param("tournamentId");
  const body = await c.req.json().catch(() => null);
  const parsed = unlockSchema.safeParse(body);
  if (!parsed.success) return invalidInput(c, parsed.error.issues);

  const cfg = await ensureConfigRow(tournamentId);
  await db
    .update(schema.customFixtureConfigs)
    .set({ round2Unlocked: parsed.data.unlocked, updatedAt: new Date() })
    .where(eq(schema.customFixtureConfigs.id, cfg.id));

  const state = await loadCustomFixtureState(tournamentId);
  return c.json(state);
});

customFixtureRouter.post("/:tournamentId/round2", async (c) => {
  const tournamentId = c.req.param("tournamentId");
  const body = await c.req.json().catch(() => null);
  const parsed = round2Schema.safeParse(body);
  if (!parsed.success) return invalidInput(c, parsed.error.issues);

  const codes = parsed.data.groups.map((g) => g.groupCode);
  if (new Set(codes).size !== 2 || !codes.includes("A") || !codes.includes("B")) {
    return fail(c, 400, "INVALID_GROUPS", "Round 2 requires Groups A and B.");
  }

  const allTeamIds = parsed.data.groups.flatMap((g) => g.slots);
  if (new Set(allTeamIds).size !== 6) {
    return fail(
      c,
      400,
      "DUPLICATE_TEAM",
      "Each of the 6 positions in Round 2 must be a different team.",
    );
  }

  const tournament = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.id, tournamentId),
    columns: {
      id: true,
      venue: true,
      startDate: true,
      oversPerInnings: true,
      playersPerSide: true,
    },
  });
  if (!tournament) return fail(c, 404, "NOT_FOUND", "Tournament not found.");

  const validTeams = await db
    .select({ id: schema.teams.id })
    .from(schema.teams)
    .where(
      and(
        eq(schema.teams.tournamentId, tournamentId),
        inArray(schema.teams.id, allTeamIds),
      ),
    );
  if (validTeams.length !== 6) {
    return fail(c, 400, "INVALID_TEAMS", "All selected teams must belong to this tournament.");
  }

  const current = await loadCustomFixtureState(tournamentId, { syncRound3: false });
  if (current?.round2.hasStartedMatches) {
    return fail(
      c,
      409,
      "MATCHES_STARTED",
      "Round 2 groups cannot be replaced after Round 2 matches have started.",
    );
  }

  const cfg = await ensureConfigRow(tournamentId);
  await db
    .update(schema.customFixtureConfigs)
    .set({
      fixtureMode: "CUSTOM",
      round2Unlocked: true,
      updatedAt: new Date(),
    })
    .where(eq(schema.customFixtureConfigs.id, cfg.id));

  const oldR2 = await db
    .select({ matchId: schema.customFixtureMatches.matchId })
    .from(schema.customFixtureMatches)
    .where(
      and(
        eq(schema.customFixtureMatches.tournamentId, tournamentId),
        eq(schema.customFixtureMatches.roundNumber, 2),
      ),
    );
  if (oldR2.length > 0) {
    await db
      .delete(schema.matches)
      .where(inArray(schema.matches.id, oldR2.map((r) => r.matchId)));
  }
  await db
    .delete(schema.customFixtureGroups)
    .where(
      and(
        eq(schema.customFixtureGroups.tournamentId, tournamentId),
        eq(schema.customFixtureGroups.roundNumber, 2),
      ),
    );

  const now = new Date();
  const r2PairingsByGroup: Array<{
    code: "A" | "B";
    pairings: Array<{ code: string; title: string; a: string; b: string }>;
  }> = [];
  for (const code of ["A", "B"] as const) {
    const group = parsed.data.groups.find((g) => g.groupCode === code)!;
    const [t1, t2, t3] = group.slots;

    await db.insert(schema.customFixtureGroups).values({
      id: crypto.randomUUID(),
      tournamentId,
      roundNumber: 2,
      groupCode: code,
      slot1TeamId: t1,
      slot2TeamId: t2,
      slot3TeamId: t3,
      createdAt: now,
      updatedAt: now,
    });

    r2PairingsByGroup.push({
      code,
      pairings: [
        { code: `R2-${code}-1`, title: `Round 2 · Group ${code} · ${code}1 vs ${code}2`, a: t1, b: t2 },
        { code: `R2-${code}-2`, title: `Round 2 · Group ${code} · ${code}3 vs ${code}1`, a: t3, b: t1 },
        { code: `R2-${code}-3`, title: `Round 2 · Group ${code} · ${code}2 vs ${code}3`, a: t2, b: t3 },
      ],
    });
  }

  let offset = 0;
  for (let roundIdx = 0; roundIdx < 3; roundIdx += 1) {
    for (const entry of r2PairingsByGroup) {
      const pair = entry.pairings[roundIdx]!;
      offset += 1;
      await createCustomRoundMatch({
        tournamentId,
        roundNumber: 2,
        groupCode: entry.code,
        matchCode: pair.code,
        title: pair.title,
        stage: "LEAGUE",
        teamAId: pair.a,
        teamBId: pair.b,
        oversPerInnings: tournament.oversPerInnings,
        playersPerSide: tournament.playersPerSide,
        venue: tournament.venue,
        scheduledAt: customMatchSlotTime(tournament.startDate, 9 + offset - 1),
      });
    }
  }

  await recordAudit(c, "CUSTOM_FIXTURE_R2_SAVE", "Tournament", tournamentId, {
    after: { groups: parsed.data.groups },
  });

  const state = await loadCustomFixtureState(tournamentId);
  return c.json(state);
});

customFixtureRouter.post("/:tournamentId/round3/confirm", async (c) => {
  const tournamentId = c.req.param("tournamentId");
  const current = await loadCustomFixtureState(tournamentId, { syncRound3: false });
  if (!current) return fail(c, 404, "NOT_FOUND", "Tournament not found.");

  if (current.round3.confirmed && current.round3.match1 && current.round3.match2) {
    return c.json(await loadCustomFixtureState(tournamentId, { syncRound3: true }));
  }

  const groupA = current.round2.groups.find((g) => g.groupCode === "A");
  const groupB = current.round2.groups.find((g) => g.groupCode === "B");
  if (!groupA || !groupB || !current.round2.completed) {
    return fail(
      c,
      400,
      "ROUND2_INCOMPLETE",
      "Complete all 6 Round 2 matches before confirming Round 3 standings.",
    );
  }

  const a1st = groupA.standings[0]?.teamId;
  const a2nd = groupA.standings[1]?.teamId;
  const b1st = groupB.standings[0]?.teamId;
  const b2nd = groupB.standings[1]?.teamId;
  if (!a1st || !a2nd || !b1st || !b2nd) {
    return fail(c, 400, "STANDINGS_MISSING", "Unable to identify top 2 teams from Group A and Group B.");
  }

  const tournament = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.id, tournamentId),
    columns: {
      venue: true,
      startDate: true,
      oversPerInnings: true,
      playersPerSide: true,
    },
  });
  if (!tournament) return fail(c, 404, "NOT_FOUND", "Tournament not found.");

  const cfg = await ensureConfigRow(tournamentId);
  await db
    .update(schema.customFixtureConfigs)
    .set({ round3Confirmed: true, updatedAt: new Date() })
    .where(eq(schema.customFixtureConfigs.id, cfg.id));

  if (!current.round3.match1) {
    await createCustomRoundMatch({
      tournamentId,
      roundNumber: 3,
      groupCode: null,
      matchCode: "R3-M1",
      title: "Match 1 · Group Winners",
      stage: "SEMI",
      teamAId: a1st,
      teamBId: b1st,
      oversPerInnings: tournament.oversPerInnings,
      playersPerSide: tournament.playersPerSide,
      venue: tournament.venue,
      scheduledAt: customMatchSlotTime(tournament.startDate, 15),
    });
  }
  if (!current.round3.match2) {
    await createCustomRoundMatch({
      tournamentId,
      roundNumber: 3,
      groupCode: null,
      matchCode: "R3-M2",
      title: "Match 2 · Runners-Up",
      stage: "SEMI",
      teamAId: a2nd,
      teamBId: b2nd,
      oversPerInnings: tournament.oversPerInnings,
      playersPerSide: tournament.playersPerSide,
      venue: tournament.venue,
      scheduledAt: customMatchSlotTime(tournament.startDate, 16),
    });
  }

  await recordAudit(c, "CUSTOM_FIXTURE_R3_CONFIRM", "Tournament", tournamentId, {
    after: { a1st, b1st, a2nd, b2nd },
  });

  const state = await loadCustomFixtureState(tournamentId, { syncRound3: true });
  return c.json(state);
});

customFixtureRouter.post("/:tournamentId/super-over", async (c) => {
  const tournamentId = c.req.param("tournamentId");
  const body = await c.req.json().catch(() => null);
  const parsed = superOverSchema.safeParse(body);
  if (!parsed.success) return invalidInput(c, parsed.error.issues);

  if (parsed.data.teamAId === parsed.data.teamBId) {
    return fail(c, 400, "SAME_TEAM", "Select two different teams for a Super Over match.");
  }

  const tournament = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.id, tournamentId),
    columns: {
      id: true,
      venue: true,
      playersPerSide: true,
    },
  });
  if (!tournament) return fail(c, 404, "NOT_FOUND", "Tournament not found.");

  const validTeams = await db
    .select({ id: schema.teams.id })
    .from(schema.teams)
    .where(
      and(
        eq(schema.teams.tournamentId, tournamentId),
        inArray(schema.teams.id, [parsed.data.teamAId, parsed.data.teamBId]),
      ),
    );
  if (validTeams.length !== 2) {
    return fail(c, 400, "INVALID_TEAMS", "Both teams must belong to this tournament.");
  }

  const now = new Date();
  const matchId = crypto.randomUUID();
  await db.insert(schema.matches).values({
    id: matchId,
    tournamentId,
    teamAId: parsed.data.teamAId,
    teamBId: parsed.data.teamBId,
    stage: "OTHER",
    scheduledAt: now,
    venue: parsed.data.venue || tournament.venue,
    oversPerInnings: 1,
    playersPerSide: tournament.playersPerSide,
    status: "SCHEDULED",
    resultNote: parsed.data.notes ? `Super Over · ${parsed.data.notes}` : "Super Over",
    createdAt: now,
    updatedAt: now,
  });

  await recordAudit(c, "SUPER_OVER_CREATE", "Match", matchId, {
    after: {
      tournamentId,
      teamAId: parsed.data.teamAId,
      teamBId: parsed.data.teamBId,
    },
  });

  return c.json({ matchId }, 201);
});
