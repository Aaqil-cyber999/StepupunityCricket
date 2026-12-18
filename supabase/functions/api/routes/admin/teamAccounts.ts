import { Hono } from "hono";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "../../lib/db/client.ts";
import { hashPassword } from "../../lib/auth.ts";
import { ensureTeamAccountsTable } from "../../lib/teamAccountsTable.ts";
import type { AppVariables } from "../../lib/requireAdmin.ts";
import { recordAudit } from "./shared.ts";

export const teamAccountsRouter = new Hono<{ Variables: AppVariables }>();

const createTeamAccountSchema = z.object({
  teamId: z.string().min(1),
  username: z.string().trim().min(3, "Username must be at least 3 characters").max(60),
  password: z.string().min(6, "Password must be at least 6 characters").max(120),
  isActive: z.boolean().optional(),
});

const updateTeamAccountSchema = z.object({
  username: z.string().trim().min(3, "Username must be at least 3 characters").max(60).optional(),
  password: z.string().min(6, "Password must be at least 6 characters").max(120).optional(),
  isActive: z.boolean().optional(),
});

teamAccountsRouter.use("*", async (_c, next) => {
  await ensureTeamAccountsTable();
  await next();
});

teamAccountsRouter.get("/", async (c) => {
  const rows = await db
    .select({
      teamId: schema.teams.id,
      teamName: schema.teams.name,
      shortName: schema.teams.shortName,
      colorHex: schema.teams.colorHex,
      logoUrl: schema.teams.logoUrl,
      tournamentId: schema.tournaments.id,
      tournamentName: schema.tournaments.name,
      accountId: schema.teamAccounts.id,
      username: schema.teamAccounts.username,
      isActive: schema.teamAccounts.isActive,
      lastLoginAt: schema.teamAccounts.lastLoginAt,
      createdAt: schema.teamAccounts.createdAt,
      updatedAt: schema.teamAccounts.updatedAt,
    })
    .from(schema.teams)
    .innerJoin(schema.tournaments, eq(schema.teams.tournamentId, schema.tournaments.id))
    .leftJoin(schema.teamAccounts, eq(schema.teams.id, schema.teamAccounts.teamId))
    .orderBy(asc(schema.tournaments.name), asc(schema.teams.name));

  c.header("Cache-Control", "no-store");
  return c.json({
    teams: rows.map((row) => ({
      teamId: row.teamId,
      teamName: row.teamName,
      shortName: row.shortName,
      colorHex: row.colorHex,
      logoUrl: row.logoUrl,
      tournamentId: row.tournamentId,
      tournamentName: row.tournamentName,
      account: row.accountId
        ? {
            id: row.accountId,
            username: row.username,
            isActive: row.isActive,
            lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
            createdAt: row.createdAt?.toISOString() ?? null,
            updatedAt: row.updatedAt?.toISOString() ?? null,
          }
        : null,
    })),
  });
});

teamAccountsRouter.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = createTeamAccountSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: "INVALID_INPUT", message: parsed.error.issues[0]?.message ?? "Invalid input." },
      400,
    );
  }

  const { teamId, username, password, isActive } = parsed.data;
  const normalizedUsername = username.trim();

  const [team] = await db
    .select({ id: schema.teams.id, name: schema.teams.name })
    .from(schema.teams)
    .where(eq(schema.teams.id, teamId))
    .limit(1);

  if (!team) {
    return c.json({ error: "NOT_FOUND", message: "Team not found." }, 404);
  }

  const [usernameConflict] = await db
    .select({ id: schema.teamAccounts.id, teamId: schema.teamAccounts.teamId })
    .from(schema.teamAccounts)
    .where(
      and(
        sql`lower(${schema.teamAccounts.username}) = lower(${normalizedUsername})`,
        ne(schema.teamAccounts.teamId, teamId),
      ),
    )
    .limit(1);

  if (usernameConflict) {
    return c.json(
      { error: "USERNAME_TAKEN", message: "That username is already used by another team." },
      409,
    );
  }

  const passwordHash = await hashPassword(password);
  const now = new Date();

  const [existing] = await db
    .select({ id: schema.teamAccounts.id })
    .from(schema.teamAccounts)
    .where(eq(schema.teamAccounts.teamId, teamId))
    .limit(1);

  let accountId: string;
  if (existing) {
    accountId = existing.id;
    await db
      .update(schema.teamAccounts)
      .set({
        username: normalizedUsername,
        passwordHash,
        isActive: isActive ?? true,
        updatedAt: now,
      })
      .where(eq(schema.teamAccounts.id, existing.id));
  } else {
    accountId = crypto.randomUUID();
    await db.insert(schema.teamAccounts).values({
      id: accountId,
      teamId,
      username: normalizedUsername,
      passwordHash,
      isActive: isActive ?? true,
      createdAt: now,
      updatedAt: now,
    });
  }

  await recordAudit(
    c,
    existing ? "TEAM_ACCOUNT_UPDATE" : "TEAM_ACCOUNT_CREATE",
    "TeamAccount",
    accountId,
    { after: { teamId, teamName: team.name, username: normalizedUsername } },
  );

  return c.json({
    account: {
      id: accountId,
      teamId,
      username: normalizedUsername,
      isActive: isActive ?? true,
    },
  });
});

teamAccountsRouter.patch("/:teamId", async (c) => {
  const teamId = c.req.param("teamId");
  const body = await c.req.json().catch(() => null);
  const parsed = updateTeamAccountSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: "INVALID_INPUT", message: parsed.error.issues[0]?.message ?? "Invalid input." },
      400,
    );
  }

  const [existing] = await db
    .select()
    .from(schema.teamAccounts)
    .where(eq(schema.teamAccounts.teamId, teamId))
    .limit(1);

  if (!existing) {
    return c.json({ error: "NOT_FOUND", message: "Team login not found." }, 404);
  }

  const updates: Partial<typeof schema.teamAccounts.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (parsed.data.username !== undefined) {
    const normalizedUsername = parsed.data.username.trim();
    const [conflict] = await db
      .select({ id: schema.teamAccounts.id })
      .from(schema.teamAccounts)
      .where(
        and(
          sql`lower(${schema.teamAccounts.username}) = lower(${normalizedUsername})`,
          ne(schema.teamAccounts.teamId, teamId),
        ),
      )
      .limit(1);
    if (conflict) {
      return c.json(
        { error: "USERNAME_TAKEN", message: "That username is already used by another team." },
        409,
      );
    }
    updates.username = normalizedUsername;
  }

  if (parsed.data.password !== undefined) {
    updates.passwordHash = await hashPassword(parsed.data.password);
  }

  if (parsed.data.isActive !== undefined) {
    updates.isActive = parsed.data.isActive;
  }

  const [updated] = await db
    .update(schema.teamAccounts)
    .set(updates)
    .where(eq(schema.teamAccounts.id, existing.id))
    .returning();

  await recordAudit(c, "TEAM_ACCOUNT_UPDATE", "TeamAccount", existing.id, {
    after: { teamId, username: updated.username, isActive: updated.isActive },
  });

  return c.json({
    account: {
      id: updated.id,
      teamId: updated.teamId,
      username: updated.username,
      isActive: updated.isActive,
      lastLoginAt: updated.lastLoginAt?.toISOString() ?? null,
    },
  });
});

teamAccountsRouter.delete("/:teamId", async (c) => {
  const teamId = c.req.param("teamId");
  const [existing] = await db
    .select({ id: schema.teamAccounts.id, username: schema.teamAccounts.username })
    .from(schema.teamAccounts)
    .where(eq(schema.teamAccounts.teamId, teamId))
    .limit(1);

  if (!existing) {
    return c.json({ error: "NOT_FOUND", message: "Team login not found." }, 404);
  }

  await db.delete(schema.teamAccounts).where(eq(schema.teamAccounts.id, existing.id));

  await recordAudit(c, "TEAM_ACCOUNT_DELETE", "TeamAccount", existing.id, {
    before: { teamId, username: existing.username },
  });

  return c.json({ ok: true });
});
