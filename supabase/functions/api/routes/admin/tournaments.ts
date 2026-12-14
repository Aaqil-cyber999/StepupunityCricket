import { Hono } from "hono";
import { and, asc, desc, eq, gte, isNotNull, lt, notInArray } from "drizzle-orm";
import {
  canTransitionTournament,
  createTournamentInputSchema,
  slugSchema,
  tournamentQuerySchema,
  tournamentStatusChangeSchema,
  updateTournamentInputSchema,
} from "@stepup/shared";
import { db, schema } from "../../lib/db/client.ts";
import type { AppVariables } from "../../lib/requireAdmin.ts";
import {
  fail,
  invalidInput,
  recordAudit,
  uniqueTournamentSlug,
} from "./shared.ts";

export const tournamentsRouter = new Hono<{ Variables: AppVariables }>();

function serializeTournamentDates(data: Record<string, unknown>) {
  const out = { ...data };
  if (out.startDate instanceof Date) out.startDate = out.startDate.toISOString();
  if (out.endDate instanceof Date) out.endDate = out.endDate.toISOString();
  return out;
}

tournamentsRouter.get("/", async (c) => {
  const query = tournamentQuerySchema.safeParse({
    status: c.req.query("status") || undefined,
    year: c.req.query("year") || undefined,
    upcoming: c.req.query("upcoming") || undefined,
    page: c.req.query("page") || undefined,
    pageSize: c.req.query("pageSize") || undefined,
  });
  if (!query.success) return invalidInput(c, query.error.issues);
  const { status, year, upcoming, page, pageSize } = query.data;

  const conditions = [];
  if (status) {
    conditions.push(eq(schema.tournaments.status, status));
  } else if (upcoming === "true") {
    conditions.push(notInArray(schema.tournaments.status, ["COMPLETED", "CANCELLED"]));
  }

  if (year) {
    conditions.push(gte(schema.tournaments.startDate, new Date(Date.UTC(year, 0, 1)).toISOString()));
    conditions.push(lt(schema.tournaments.startDate, new Date(Date.UTC(year + 1, 0, 1)).toISOString()));
  }
  if (upcoming === "true") {
    conditions.push(gte(schema.tournaments.startDate, new Date().toISOString()));
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const all = await db.query.tournaments.findMany({
    where,
    orderBy: [desc(schema.tournaments.startDate), asc(schema.tournaments.name)],
    with: {
      teams: { columns: { id: true } },
      matches: { columns: { id: true } },
      playerRegistrations: { columns: { id: true } },
    },
  });

  const total = all.length;
  const paged = all
    .slice((page - 1) * pageSize, page * pageSize)
    .map(({ teams, matches, playerRegistrations, ...rest }) => ({
      ...rest,
      _count: {
        teams: teams.length,
        matches: matches.length,
        registrations: playerRegistrations.length,
      },
    }));

  c.header("Cache-Control", "no-store");
  return c.json({ items: paged, page, pageSize, total });
});

tournamentsRouter.get("/slug/:slug", async (c) => {
  const slug = slugSchema.safeParse(c.req.param("slug"));
  if (!slug.success) return invalidInput(c, slug.error.issues);
  const tournament = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.slug, slug.data),
  });
  if (!tournament) return fail(c, 404, "NOT_FOUND", "Tournament not found.");
  return c.json(tournament);
});

tournamentsRouter.get("/:id", async (c) => {
  const tournament = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.id, c.req.param("id")),
    with: {
      teams: { columns: { id: true } },
      matches: { columns: { id: true } },
      playerRegistrations: { columns: { id: true } },
    },
  });
  if (!tournament) return fail(c, 404, "NOT_FOUND", "Tournament not found.");
  const { teams, matches, playerRegistrations, ...rest } = tournament;
  return c.json({
    ...rest,
    _count: {
      teams: teams.length,
      matches: matches.length,
      registrations: playerRegistrations.length,
    },
  });
});

tournamentsRouter.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = createTournamentInputSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);

  const data = input.data;
  if (data.endDate && data.endDate < data.startDate) {
    return fail(
      c,
      400,
      "INVALID_INPUT",
      "The end date cannot be before the start date.",
    );
  }

  const slug = await uniqueTournamentSlug(data.name);
  const now = new Date().toISOString();
  const [tournament] = await db
    .insert(schema.tournaments)
    .values({
      id: crypto.randomUUID(),
      ...serializeTournamentDates(data as Record<string, unknown>),
      slug,
      createdById: c.get("admin")?.id ?? null,
      createdAt: now,
      updatedAt: now,
    } as typeof schema.tournaments.$inferInsert)
    .returning();

  await recordAudit(c, "TOURNAMENT_CREATE", "Tournament", tournament!.id, {
    after: tournament,
  });

  return c.json(tournament, 201);
});

tournamentsRouter.patch("/:id", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = updateTournamentInputSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);

  const existing = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.id, c.req.param("id")),
  });
  if (!existing) return fail(c, 404, "NOT_FOUND", "Tournament not found.");

  if (
    input.data.knockoutTeams !== undefined &&
    input.data.knockoutTeams !== existing.knockoutTeams
  ) {
    const knockoutMatches = await db
      .select({ id: schema.matches.id })
      .from(schema.matches)
      .where(
        and(
          eq(schema.matches.tournamentId, existing.id),
          isNotNull(schema.matches.bracketSlot),
        ),
      );
    if (knockoutMatches.length > 0) {
      return fail(
        c,
        409,
        "KNOCKOUT_FIXTURES_EXIST",
        "Knockout fixtures already exist. Delete them before changing the knockout stage.",
      );
    }
  }

  const startDate = input.data.startDate ?? new Date(existing.startDate);
  const endDate =
    input.data.endDate !== undefined
      ? input.data.endDate
      : existing.endDate
        ? new Date(existing.endDate)
        : null;
  if (endDate && endDate < startDate) {
    return fail(
      c,
      400,
      "INVALID_INPUT",
      "The end date cannot be before the start date.",
    );
  }

  const [tournament] = await db
    .update(schema.tournaments)
    .set({
      ...serializeTournamentDates(input.data as Record<string, unknown>),
      updatedAt: new Date().toISOString(),
    } as Partial<typeof schema.tournaments.$inferInsert>)
    .where(eq(schema.tournaments.id, existing.id))
    .returning();

  if (
    input.data.oversPerInnings !== undefined ||
    input.data.playersPerSide !== undefined
  ) {
    await db
      .update(schema.matches)
      .set({
        oversPerInnings: tournament!.oversPerInnings,
        playersPerSide: tournament!.playersPerSide,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(schema.matches.tournamentId, tournament!.id),
          eq(schema.matches.status, "SCHEDULED"),
        ),
      );
  }

  await recordAudit(c, "TOURNAMENT_UPDATE", "Tournament", tournament!.id, {
    before: existing,
    after: tournament,
  });

  return c.json(tournament);
});

tournamentsRouter.patch("/:id/status", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = tournamentStatusChangeSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);

  const existing = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.id, c.req.param("id")),
  });
  if (!existing) return fail(c, 404, "NOT_FOUND", "Tournament not found.");

  if (!canTransitionTournament(existing.status, input.data.status)) {
    return fail(
      c,
      409,
      "INVALID_TRANSITION",
      `A tournament cannot move from ${existing.status} to ${input.data.status}.`,
    );
  }

  if (
    ["POSTPONED", "CANCELLED"].includes(input.data.status) &&
    !input.data.reason
  ) {
    return fail(
      c,
      400,
      "INVALID_INPUT",
      "A reason is required for this status change.",
    );
  }

  const [tournament] = await db
    .update(schema.tournaments)
    .set({
      status: input.data.status,
      statusReason: input.data.reason ?? null,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(schema.tournaments.id, existing.id))
    .returning();

  await recordAudit(c, "TOURNAMENT_STATUS", "Tournament", tournament!.id, {
    reason: input.data.reason,
    before: { status: existing.status },
    after: { status: tournament!.status },
  });

  return c.json(tournament);
});

tournamentsRouter.delete("/:id", async (c) => {
  const tournament = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.id, c.req.param("id")),
    with: {
      teams: { columns: { id: true } },
      matches: { columns: { id: true } },
      playerRegistrations: { columns: { id: true } },
    },
  });
  if (!tournament) return fail(c, 404, "NOT_FOUND", "Tournament not found.");

  if (
    tournament.teams.length > 0 ||
    tournament.matches.length > 0 ||
    tournament.playerRegistrations.length > 0
  ) {
    return fail(
      c,
      409,
      "TOURNAMENT_IN_USE",
      "This tournament has teams, matches or registrations and cannot be deleted.",
    );
  }

  await db
    .delete(schema.tournaments)
    .where(eq(schema.tournaments.id, tournament.id));
  await recordAudit(c, "TOURNAMENT_DELETE", "Tournament", tournament.id, {
    before: tournament,
  });
  return c.json({ ok: true });
});
