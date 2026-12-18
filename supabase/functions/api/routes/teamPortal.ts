import { Hono, type Context } from "hono";
import { and, asc, eq, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import {
  battingStyles,
  bowlingStyles,
  playingRoles,
} from "@stepup/shared";
import { db, schema } from "../lib/db/client.ts";
import {
  createTeamSessionToken,
  verifyPassword,
  verifyTeamSessionToken,
} from "../lib/auth.ts";
import { ensureTeamAccountsTable } from "../lib/teamAccountsTable.ts";

interface TeamSessionContext {
  accountId: string;
  teamId: string;
  username: string;
}

export const teamPortalRouter = new Hono<{
  Variables: { teamSession: TeamSessionContext };
}>();

const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

const safeImageUrlSchema = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (value) => value === "" || /^(https?:\/\/|\/)/i.test(value),
    "URL must start with http://, https://, or /",
  )
  .nullable()
  .optional();

const updateTeamSchema = z.object({
  name: z.string().trim().min(2, "Team name must be at least 2 characters").max(60).optional(),
  shortName: z.string().trim().max(6).nullable().optional(),
  logoUrl: safeImageUrlSchema,
});

const createPlayerSchema = z.object({
  fullName: z.string().trim().min(2, "Player name must be at least 2 characters").max(80),
  displayName: z.string().trim().max(80).nullable().optional(),
  playingRole: z.enum(playingRoles).optional(),
  battingStyle: z.enum(battingStyles).optional(),
  bowlingStyle: z.enum(bowlingStyles).optional(),
  photoUrl: safeImageUrlSchema,
});

const updatePlayerSchema = z.object({
  fullName: z.string().trim().min(2, "Player name must be at least 2 characters").max(80).optional(),
  displayName: z.string().trim().max(80).nullable().optional(),
  playingRole: z.enum(playingRoles).optional(),
  battingStyle: z.enum(battingStyles).optional(),
  bowlingStyle: z.enum(bowlingStyles).optional(),
  photoUrl: safeImageUrlSchema,
});

function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/);
  const firstName = (parts[0] ?? "").slice(0, 60);
  const lastName = parts.slice(1).join(" ").slice(0, 60);
  return { firstName, lastName };
}

function formatFullName(firstName: string, lastName: string): string {
  return [firstName, lastName].filter(Boolean).join(" ").trim();
}

teamPortalRouter.use("*", async (_c, next) => {
  await ensureTeamAccountsTable();
  await next();
});

async function requireTeamSession(c: Context): Promise<TeamSessionContext | Response> {
  const token = c.req.header("x-team-token")?.trim();
  if (!token) {
    return c.json({ error: "UNAUTHORIZED", message: "Team login is required." }, 401);
  }
  const claims = await verifyTeamSessionToken(token);
  if (!claims) {
    return c.json({ error: "UNAUTHORIZED", message: "Team session expired. Please sign in again." }, 401);
  }
  const [account] = await db
    .select({
      id: schema.teamAccounts.id,
      teamId: schema.teamAccounts.teamId,
      username: schema.teamAccounts.username,
      isActive: schema.teamAccounts.isActive,
    })
    .from(schema.teamAccounts)
    .where(eq(schema.teamAccounts.id, claims.sub))
    .limit(1);

  if (!account || !account.isActive || account.teamId !== claims.teamId) {
    return c.json({ error: "UNAUTHORIZED", message: "Team account is inactive or unavailable." }, 401);
  }

  return {
    accountId: account.id,
    teamId: account.teamId,
    username: account.username,
  };
}

async function loadTeamPortalState(teamId: string) {
  const [teamRow] = await db
    .select({
      id: schema.teams.id,
      name: schema.teams.name,
      shortName: schema.teams.shortName,
      colorHex: schema.teams.colorHex,
      logoUrl: schema.teams.logoUrl,
      tournamentId: schema.teams.tournamentId,
      tournamentName: schema.tournaments.name,
      maxSquadSize: schema.tournaments.maxSquadSize,
    })
    .from(schema.teams)
    .innerJoin(schema.tournaments, eq(schema.teams.tournamentId, schema.tournaments.id))
    .where(eq(schema.teams.id, teamId))
    .limit(1);

  if (!teamRow) return null;

  const squadRows = await db
    .select({
      id: schema.players.id,
      firstName: schema.players.firstName,
      lastName: schema.players.lastName,
      displayName: schema.players.displayName,
      playingRole: schema.players.playingRole,
      battingStyle: schema.players.battingStyle,
      bowlingStyle: schema.players.bowlingStyle,
      photoUrl: schema.players.photoUrl,
    })
    .from(schema.teamMemberships)
    .innerJoin(schema.players, eq(schema.teamMemberships.playerId, schema.players.id))
    .where(
      and(
        eq(schema.teamMemberships.teamId, teamId),
        isNull(schema.teamMemberships.leftAt),
        eq(schema.players.isActive, true),
      ),
    )
    .orderBy(asc(schema.players.firstName), asc(schema.players.lastName));

  return {
    ...teamRow,
    players: squadRows.map((row) => ({
      id: row.id,
      fullName: formatFullName(row.firstName, row.lastName),
      displayName: row.displayName,
      playingRole: row.playingRole,
      battingStyle: row.battingStyle,
      bowlingStyle: row.bowlingStyle,
      photoUrl: row.photoUrl,
      jerseyNumber: null,
    })),
  };
}

teamPortalRouter.post("/login", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: "INVALID_INPUT", message: parsed.error.issues[0]?.message ?? "Username and password are required." },
      400,
    );
  }

  const usernameInput = parsed.data.username.trim();
  const [account] = await db
    .select()
    .from(schema.teamAccounts)
    .where(sql`lower(${schema.teamAccounts.username}) = lower(${usernameInput})`)
    .limit(1);

  if (!account || !account.isActive) {
    return c.json({ error: "INVALID_CREDENTIALS", message: "Invalid username or password." }, 401);
  }

  const valid = await verifyPassword(account.passwordHash, parsed.data.password);
  if (!valid) {
    return c.json({ error: "INVALID_CREDENTIALS", message: "Invalid username or password." }, 401);
  }

  const team = await loadTeamPortalState(account.teamId);
  if (!team) {
    return c.json({ error: "NOT_FOUND", message: "Associated team no longer exists." }, 404);
  }

  await db
    .update(schema.teamAccounts)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(schema.teamAccounts.id, account.id));

  const token = await createTeamSessionToken({
    id: account.id,
    teamId: account.teamId,
    username: account.username,
  });

  c.header("Cache-Control", "no-store");
  return c.json({
    token,
    account: {
      id: account.id,
      username: account.username,
    },
    team,
  });
});

teamPortalRouter.get("/me", async (c) => {
  const session = await requireTeamSession(c);
  if (session instanceof Response) return session;

  const team = await loadTeamPortalState(session.teamId);
  if (!team) {
    return c.json({ error: "NOT_FOUND", message: "Team not found." }, 404);
  }

  c.header("Cache-Control", "no-store");
  return c.json({
    account: {
      id: session.accountId,
      username: session.username,
    },
    team,
  });
});

teamPortalRouter.patch("/team", async (c) => {
  const session = await requireTeamSession(c);
  if (session instanceof Response) return session;

  const body = await c.req.json().catch(() => null);
  const parsed = updateTeamSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: "INVALID_INPUT", message: parsed.error.issues[0]?.message ?? "Invalid team details." },
      400,
    );
  }

  const [current] = await db
    .select({
      id: schema.teams.id,
      tournamentId: schema.teams.tournamentId,
    })
    .from(schema.teams)
    .where(eq(schema.teams.id, session.teamId))
    .limit(1);

  if (!current) {
    return c.json({ error: "NOT_FOUND", message: "Team not found." }, 404);
  }

  const updates: Partial<typeof schema.teams.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (parsed.data.name !== undefined) {
    const nextName = parsed.data.name.trim();
    const [duplicate] = await db
      .select({ id: schema.teams.id })
      .from(schema.teams)
      .where(
        and(
          eq(schema.teams.tournamentId, current.tournamentId),
          sql`lower(${schema.teams.name}) = lower(${nextName})`,
          ne(schema.teams.id, current.id),
        ),
      )
      .limit(1);
    if (duplicate) {
      return c.json(
        { error: "DUPLICATE_NAME", message: "Another team in this tournament already uses that name." },
        409,
      );
    }
    updates.name = nextName;
  }

  if (parsed.data.shortName !== undefined) {
    updates.shortName = parsed.data.shortName ? parsed.data.shortName.trim().toUpperCase() : null;
  }

  if (parsed.data.logoUrl !== undefined) {
    updates.logoUrl = parsed.data.logoUrl ? parsed.data.logoUrl.trim() : null;
  }

  await db.update(schema.teams).set(updates).where(eq(schema.teams.id, current.id));
  const team = await loadTeamPortalState(current.id);
  return c.json({ team });
});

teamPortalRouter.post("/players", async (c) => {
  const session = await requireTeamSession(c);
  if (session instanceof Response) return session;

  const body = await c.req.json().catch(() => null);
  const parsed = createPlayerSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: "INVALID_INPUT", message: parsed.error.issues[0]?.message ?? "Invalid player details." },
      400,
    );
  }

  const teamState = await loadTeamPortalState(session.teamId);
  if (!teamState) {
    return c.json({ error: "NOT_FOUND", message: "Team not found." }, 404);
  }

  if (teamState.players.length >= teamState.maxSquadSize) {
    return c.json(
      {
        error: "SQUAD_FULL",
        message: `Maximum squad size (${teamState.maxSquadSize}) reached.`,
      },
      400,
    );
  }

  const now = new Date();
  const playerId = crypto.randomUUID();
  const membershipId = crypto.randomUUID();
  const { firstName, lastName } = splitFullName(parsed.data.fullName);
  const displayName = parsed.data.displayName?.trim() || null;

  await db.transaction(async (tx) => {
    await tx.insert(schema.players).values({
      id: playerId,
      firstName,
      lastName,
      displayName,
      playingRole: parsed.data.playingRole ?? "ALL_ROUNDER",
      battingStyle: parsed.data.battingStyle ?? "RIGHT_HAND",
      bowlingStyle: parsed.data.bowlingStyle ?? "RIGHT_ARM",
      photoUrl: parsed.data.photoUrl?.trim() || null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(schema.teamMemberships).values({
      id: membershipId,
      teamId: teamState.id,
      playerId,
      tournamentId: teamState.tournamentId,
      joinedAt: now,
    });
  });

  const updated = await loadTeamPortalState(session.teamId);
  return c.json({ team: updated }, 201);
});

teamPortalRouter.patch("/players/:playerId", async (c) => {
  const session = await requireTeamSession(c);
  if (session instanceof Response) return session;

  const playerId = c.req.param("playerId");
  const body = await c.req.json().catch(() => null);
  const parsed = updatePlayerSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: "INVALID_INPUT", message: parsed.error.issues[0]?.message ?? "Invalid player details." },
      400,
    );
  }

  const [membership] = await db
    .select({ id: schema.teamMemberships.id })
    .from(schema.teamMemberships)
    .where(
      and(
        eq(schema.teamMemberships.teamId, session.teamId),
        eq(schema.teamMemberships.playerId, playerId),
        isNull(schema.teamMemberships.leftAt),
      ),
    )
    .limit(1);

  if (!membership) {
    return c.json({ error: "NOT_FOUND", message: "Player does not belong to your team." }, 404);
  }

  const updates: Partial<typeof schema.players.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (parsed.data.fullName !== undefined) {
    const { firstName, lastName } = splitFullName(parsed.data.fullName);
    updates.firstName = firstName;
    updates.lastName = lastName;
  }
  if (parsed.data.displayName !== undefined) {
    updates.displayName = parsed.data.displayName ? parsed.data.displayName.trim() : null;
  }
  if (parsed.data.playingRole !== undefined) updates.playingRole = parsed.data.playingRole;
  if (parsed.data.battingStyle !== undefined) updates.battingStyle = parsed.data.battingStyle;
  if (parsed.data.bowlingStyle !== undefined) updates.bowlingStyle = parsed.data.bowlingStyle;
  if (parsed.data.photoUrl !== undefined) {
    updates.photoUrl = parsed.data.photoUrl ? parsed.data.photoUrl.trim() : null;
  }

  await db.update(schema.players).set(updates).where(eq(schema.players.id, playerId));
  const updated = await loadTeamPortalState(session.teamId);
  return c.json({ team: updated });
});

teamPortalRouter.delete("/players/:playerId", async (c) => {
  const session = await requireTeamSession(c);
  if (session instanceof Response) return session;

  const playerId = c.req.param("playerId");
  const [membership] = await db
    .select({ id: schema.teamMemberships.id })
    .from(schema.teamMemberships)
    .where(
      and(
        eq(schema.teamMemberships.teamId, session.teamId),
        eq(schema.teamMemberships.playerId, playerId),
        isNull(schema.teamMemberships.leftAt),
      ),
    )
    .limit(1);

  if (!membership) {
    return c.json({ error: "NOT_FOUND", message: "Player does not belong to your team." }, 404);
  }

  await db
    .update(schema.teamMemberships)
    .set({ leftAt: new Date() })
    .where(eq(schema.teamMemberships.id, membership.id));

  const updated = await loadTeamPortalState(session.teamId);
  return c.json({ team: updated });
});
