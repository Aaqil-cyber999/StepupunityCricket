import { Hono } from "hono";
import { and, asc, desc, eq, ilike, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "../../lib/db/client.ts";
import type { AppVariables } from "../../lib/requireAdmin.ts";
import { fail, invalidInput, recordAudit } from "./shared.ts";

export const teamsRouter = new Hono<{ Variables: AppVariables }>();

const colorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Colour must be a #rrggbb hex value.");

const createTeamSchema = z.object({
  tournamentId: z.string().min(1),
  name: z.string().trim().min(1).max(60),
  shortName: z.string().trim().min(1).max(6).optional().nullable(),
  colorHex: colorSchema.default("#22c55e"),
  captainPlayerId: z.string().min(1).nullable().optional(),
  viceCaptainPlayerId: z.string().min(1).nullable().optional(),
});

const updateTeamSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  shortName: z.string().trim().min(1).max(6).nullable().optional(),
  colorHex: colorSchema.optional(),
  captainPlayerId: z.string().min(1).nullable().optional(),
  viceCaptainPlayerId: z.string().min(1).nullable().optional(),
});

const memberSchema = z.object({ playerId: z.string().min(1) });

const squadPlayerJsonSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  displayName: z.string().trim().max(80).nullable().optional(),
  contactNumber: z.string().trim().max(30).nullable().optional(),
  playingRole: z
    .enum(["BATTER", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"])
    .default("ALL_ROUNDER"),
  photoUrl: z.string().trim().max(500).nullable().optional(),
});

function splitPlayerName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return { firstName: (parts[0] ?? "Player").slice(0, 60), lastName: "-" };
  }
  return {
    firstName: parts[0]!.slice(0, 60),
    lastName: parts.slice(1).join(" ").slice(0, 60),
  };
}

async function loadTeamWithDetails(teamId: string) {
  const team = await db.query.teams.findFirst({
    where: eq(schema.teams.id, teamId),
    with: {
      tournament: { columns: { id: true, name: true, maxSquadSize: true, startDate: true } },
      player_captainPlayerId: {
        columns: { id: true, firstName: true, lastName: true, displayName: true },
      },
      player_viceCaptainPlayerId: {
        columns: { id: true, firstName: true, lastName: true, displayName: true },
      },
      teamMemberships: {
        where: isNull(schema.teamMemberships.leftAt),
        orderBy: [asc(schema.teamMemberships.joinedAt)],
        with: {
          player: {
            columns: {
              id: true,
              firstName: true,
              lastName: true,
              displayName: true,
              playingRole: true,
              isActive: true,
            },
          },
        },
      },
      matches_teamAId: { columns: { id: true } },
      matches_teamBId: { columns: { id: true } },
    },
  });
  if (!team) return null;
  const {
    player_captainPlayerId: captain,
    player_viceCaptainPlayerId: viceCaptain,
    teamMemberships: memberships,
    matches_teamAId,
    matches_teamBId,
    ...rest
  } = team;
  return {
    ...rest,
    captain,
    viceCaptain,
    memberships,
    _count: {
      matchesAsTeamA: matches_teamAId.length,
      matchesAsTeamB: matches_teamBId.length,
    },
  };
}

teamsRouter.get("/applications", async (c) => {
  const statusQuery = c.req.query("status");
  const statusFilter =
    statusQuery && ["PENDING", "APPROVED", "REJECTED"].includes(statusQuery)
      ? (statusQuery as "PENDING" | "APPROVED" | "REJECTED")
      : undefined;

  const items = await db.query.teamApplications.findMany({
    where: statusFilter ? eq(schema.teamApplications.status, statusFilter) : undefined,
    orderBy: [desc(schema.teamApplications.submittedAt)],
    limit: 100,
    with: {
      tournament: { columns: { id: true, name: true, slug: true, maxSquadSize: true } },
      team: { columns: { id: true, name: true } },
    },
  });

  c.header("Cache-Control", "no-store");
  return c.json({ items });
});

teamsRouter.post("/applications/:id/accept", async (c) => {
  const id = c.req.param("id");
  const application = await db.query.teamApplications.findFirst({
    where: eq(schema.teamApplications.id, id),
    with: {
      tournament: { columns: { id: true, name: true, maxSquadSize: true } },
    },
  });
  if (!application) return fail(c, 404, "NOT_FOUND", "Team application not found.");
  if (application.status === "APPROVED") {
    return fail(c, 409, "ALREADY_APPROVED", "Team application was already accepted.");
  }

  const existingTeam = await db.query.teams.findFirst({
    where: and(
      eq(schema.teams.tournamentId, application.tournamentId),
      ilike(schema.teams.name, application.teamName),
    ),
    columns: { id: true },
  });
  if (existingTeam) {
    return fail(
      c,
      409,
      "DUPLICATE_TEAM",
      "A team with this name already exists in this tournament.",
    );
  }

  const parsedPlayers = z
    .array(squadPlayerJsonSchema)
    .safeParse(application.playersJson ?? []);
  const squadList = parsedPlayers.success ? parsedPlayers.data : [];

  const createdTeam = await db.transaction(async (tx) => {
    const now = new Date();
    const captainId = crypto.randomUUID();
    const captainSplit = splitPlayerName(application.captainName);

    await tx.insert(schema.players).values({
      id: captainId,
      firstName: captainSplit.firstName,
      lastName: captainSplit.lastName,
      displayName: application.captainDisplayName || application.captainName,
      playingRole: application.captainRole,
      battingStyle: "RIGHT_HAND",
      bowlingStyle: "NONE",
      photoUrl: application.captainPhotoUrl,
      bio: `Team registration contact: ${application.contactNumber} | Team: ${application.teamName} (${application.playerCount} players)`,
      updatedAt: now,
    });

    const teamId = crypto.randomUUID();
    await tx.insert(schema.teams).values({
      id: teamId,
      tournamentId: application.tournamentId,
      name: application.teamName,
      shortName: application.shortName,
      captainPlayerId: captainId,
      updatedAt: now,
    });

    await tx.insert(schema.playerRegistrations).values({
      id: crypto.randomUUID(),
      tournamentId: application.tournamentId,
      playerId: captainId,
      status: "REGISTERED",
    });
    await tx.insert(schema.teamMemberships).values({
      id: crypto.randomUUID(),
      teamId,
      tournamentId: application.tournamentId,
      playerId: captainId,
    });

    const extraPlayers = squadList.slice(
      0,
      Math.max(0, application.tournament.maxSquadSize - 1),
    );
    for (const entry of extraPlayers) {
      const playerId = crypto.randomUUID();
      const split = splitPlayerName(entry.fullName);
      await tx.insert(schema.players).values({
        id: playerId,
        firstName: split.firstName,
        lastName: split.lastName,
        displayName: entry.displayName || entry.fullName,
        playingRole: entry.playingRole,
        battingStyle: "RIGHT_HAND",
        bowlingStyle: "NONE",
        photoUrl: entry.photoUrl ?? null,
        bio: entry.contactNumber
          ? `Contact: ${entry.contactNumber} | Team: ${application.teamName}`
          : `Team: ${application.teamName}`,
        updatedAt: now,
      });
      await tx.insert(schema.playerRegistrations).values({
        id: crypto.randomUUID(),
        tournamentId: application.tournamentId,
        playerId,
        status: "REGISTERED",
      });
      await tx.insert(schema.teamMemberships).values({
        id: crypto.randomUUID(),
        teamId,
        tournamentId: application.tournamentId,
        playerId,
      });
    }

    await tx
      .update(schema.teamApplications)
      .set({
        status: "APPROVED",
        reviewedAt: now,
        reviewedBy: c.get("adminUser")?.username ?? "admin",
        teamId,
        updatedAt: now,
      })
      .where(eq(schema.teamApplications.id, application.id));

    await recordAudit(tx, c, {
      action: "TEAM_APPLICATION_ACCEPTED",
      entityType: "TeamApplication",
      entityId: application.id,
      after: { teamId, teamName: application.teamName },
    });

    return { id: teamId, name: application.teamName };
  });

  return c.json({ ok: true, team: createdTeam });
});

teamsRouter.post("/applications/:id/reject", async (c) => {
  const id = c.req.param("id");
  const application = await db.query.teamApplications.findFirst({
    where: eq(schema.teamApplications.id, id),
    columns: { id: true },
  });
  if (!application) return fail(c, 404, "NOT_FOUND", "Team application not found.");

  const body = await c.req.json().catch(() => null);
  const reviewNotes =
    typeof body?.reviewNotes === "string"
      ? body.reviewNotes.trim().slice(0, 500) || null
      : null;

  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(schema.teamApplications)
      .set({
        status: "REJECTED",
        reviewedAt: now,
        reviewedBy: c.get("adminUser")?.username ?? "admin",
        reviewNotes,
        updatedAt: now,
      })
      .where(eq(schema.teamApplications.id, id));

    await recordAudit(tx, c, {
      action: "TEAM_APPLICATION_REJECTED",
      entityType: "TeamApplication",
      entityId: id,
      after: { status: "REJECTED", reviewNotes },
    });
  });

  return c.json({ ok: true });
});

teamsRouter.get("/", async (c) => {
  const tournamentId = c.req.query("tournamentId") || undefined;

  const rows = await db.query.teams.findMany({
    where: tournamentId ? eq(schema.teams.tournamentId, tournamentId) : undefined,
    limit: 200,
    with: {
      tournament: { columns: { id: true, name: true, maxSquadSize: true, startDate: true } },
      player_captainPlayerId: {
        columns: { id: true, firstName: true, lastName: true, displayName: true },
      },
      player_viceCaptainPlayerId: {
        columns: { id: true, firstName: true, lastName: true, displayName: true },
      },
      teamMemberships: {
        where: isNull(schema.teamMemberships.leftAt),
        orderBy: [asc(schema.teamMemberships.joinedAt)],
        with: {
          player: {
            columns: {
              id: true,
              firstName: true,
              lastName: true,
              displayName: true,
              playingRole: true,
              isActive: true,
            },
          },
        },
      },
      matches_teamAId: { columns: { id: true } },
      matches_teamBId: { columns: { id: true } },
    },
  });

  const items = rows
    .sort((a, b) => {
      const dateDiff =
        new Date(b.tournament.startDate).getTime() -
        new Date(a.tournament.startDate).getTime();
      return dateDiff !== 0 ? dateDiff : a.name.localeCompare(b.name);
    })
    .map(
      ({
        player_captainPlayerId,
        player_viceCaptainPlayerId,
        teamMemberships,
        matches_teamAId,
        matches_teamBId,
        ...rest
      }) => ({
        ...rest,
        captain: player_captainPlayerId,
        viceCaptain: player_viceCaptainPlayerId,
      memberships: teamMemberships,
      _count: {
        matchesAsTeamA: matches_teamAId.length,
        matchesAsTeamB: matches_teamBId.length,
      },
    }));

  c.header("Cache-Control", "no-store");
  return c.json({ items });
});

teamsRouter.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = createTeamSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);
  const data = input.data;

  const tournament = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.id, data.tournamentId),
    columns: { id: true, status: true },
  });
  if (!tournament) return fail(c, 404, "NOT_FOUND", "Tournament not found.");
  if (["COMPLETED", "CANCELLED"].includes(tournament.status)) {
    return fail(c, 409, "TOURNAMENT_CLOSED", "This tournament is closed.");
  }

  const existing = await db.query.teams.findFirst({
    where: and(
      eq(schema.teams.tournamentId, data.tournamentId),
      eq(schema.teams.name, data.name),
    ),
    columns: { id: true },
  });
  if (existing) {
    return fail(c, 409, "DUPLICATE_TEAM", "A team with this name already exists.");
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db.insert(schema.teams).values({
    id,
    tournamentId: data.tournamentId,
    name: data.name,
    shortName: data.shortName || null,
    colorHex: data.colorHex,
    captainPlayerId: data.captainPlayerId ?? null,
    viceCaptainPlayerId: data.viceCaptainPlayerId ?? null,
    createdAt: now,
    updatedAt: now,
  });

  const team = await loadTeamWithDetails(id);
  await recordAudit(c, "TEAM_CREATE", "Team", id, { after: team });
  return c.json(team, 201);
});

teamsRouter.patch("/:id", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = updateTeamSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);

  const existing = await db.query.teams.findFirst({
    where: eq(schema.teams.id, c.req.param("id")),
  });
  if (!existing) return fail(c, 404, "NOT_FOUND", "Team not found.");

  const data = input.data;
  for (const [label, playerId] of [
    ["captain", data.captainPlayerId],
    ["vice-captain", data.viceCaptainPlayerId],
  ] as const) {
    if (!playerId) continue;
    const membership = await db.query.teamMemberships.findFirst({
      where: and(
        eq(schema.teamMemberships.teamId, existing.id),
        eq(schema.teamMemberships.playerId, playerId),
        isNull(schema.teamMemberships.leftAt),
      ),
      columns: { id: true },
    });
    if (!membership) {
      return fail(
        c,
        400,
        "INVALID_INPUT",
        `The ${label} must be an active member of this squad.`,
      );
    }
  }

  if (data.name && data.name !== existing.name) {
    const duplicate = await db.query.teams.findFirst({
      where: and(
        eq(schema.teams.tournamentId, existing.tournamentId),
        eq(schema.teams.name, data.name),
      ),
      columns: { id: true },
    });
    if (duplicate) {
      return fail(c, 409, "DUPLICATE_TEAM", "A team with this name already exists.");
    }
  }

  await db
    .update(schema.teams)
    .set({
      ...data,
      shortName: data.shortName === undefined ? undefined : data.shortName || null,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(schema.teams.id, existing.id));

  const team = await loadTeamWithDetails(existing.id);
  await recordAudit(c, "TEAM_UPDATE", "Team", existing.id, {
    before: existing,
    after: team,
  });
  return c.json(team);
});

teamsRouter.post("/:id/members", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = memberSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);

  const team = await db.query.teams.findFirst({
    where: eq(schema.teams.id, c.req.param("id")),
    with: {
      tournament: { columns: { maxSquadSize: true, status: true } },
      teamMemberships: {
        where: isNull(schema.teamMemberships.leftAt),
        columns: { id: true },
      },
    },
  });
  if (!team) return fail(c, 404, "NOT_FOUND", "Team not found.");

  const player = await db.query.players.findFirst({
    where: eq(schema.players.id, input.data.playerId),
    columns: {
      id: true,
      isActive: true,
      mergedIntoId: true,
      firstName: true,
      lastName: true,
      displayName: true,
    },
  });
  if (!player) return fail(c, 404, "NOT_FOUND", "Player not found.");
  if (!player.isActive || player.mergedIntoId) {
    return fail(c, 409, "PLAYER_INACTIVE", "This player is not active.");
  }

  if (team.teamMemberships.length >= team.tournament.maxSquadSize) {
    return fail(
      c,
      409,
      "SQUAD_FULL",
      `The squad is limited to ${team.tournament.maxSquadSize} players.`,
    );
  }

  const activeElsewhere = await db.query.teamMemberships.findFirst({
    where: and(
      eq(schema.teamMemberships.tournamentId, team.tournamentId),
      eq(schema.teamMemberships.playerId, player.id),
      isNull(schema.teamMemberships.leftAt),
      ne(schema.teamMemberships.teamId, team.id),
    ),
    with: { team: { columns: { name: true } } },
  });
  if (activeElsewhere) {
    const playerName =
      player.displayName || `${player.firstName} ${player.lastName}`;
    return fail(
      c,
      409,
      "PLAYER_IN_SQUAD",
      `${playerName} is already in ${activeElsewhere.team.name}.`,
    );
  }

  const previous = await db.query.teamMemberships.findFirst({
    where: and(
      eq(schema.teamMemberships.teamId, team.id),
      eq(schema.teamMemberships.playerId, player.id),
    ),
  });

  const now = new Date().toISOString();
  const [membership] = previous
    ? await db
        .update(schema.teamMemberships)
        .set({ leftAt: null, joinedAt: now, reason: null })
        .where(eq(schema.teamMemberships.id, previous.id))
        .returning()
    : await db
        .insert(schema.teamMemberships)
        .values({
          id: crypto.randomUUID(),
          teamId: team.id,
          tournamentId: team.tournamentId,
          playerId: player.id,
          joinedAt: now,
        })
        .returning();

  await recordAudit(c, "TEAM_MEMBER_ADD", "Team", team.id, {
    after: { playerId: player.id },
  });
  return c.json(membership, 201);
});

teamsRouter.delete("/:id/members/:playerId", async (c) => {
  const team = await db.query.teams.findFirst({
    where: eq(schema.teams.id, c.req.param("id")),
  });
  if (!team) return fail(c, 404, "NOT_FOUND", "Team not found.");

  const playerId = c.req.param("playerId");
  const membership = await db.query.teamMemberships.findFirst({
    where: and(
      eq(schema.teamMemberships.teamId, team.id),
      eq(schema.teamMemberships.playerId, playerId),
    ),
  });
  if (!membership || membership.leftAt) {
    return fail(c, 404, "NOT_FOUND", "This player is not in the squad.");
  }

  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    await tx
      .update(schema.teamMemberships)
      .set({ leftAt: now, reason: "Removed from squad by admin." })
      .where(eq(schema.teamMemberships.id, membership.id));

    await tx
      .update(schema.teams)
      .set({
        captainPlayerId:
          team.captainPlayerId === playerId ? null : team.captainPlayerId,
        viceCaptainPlayerId:
          team.viceCaptainPlayerId === playerId ? null : team.viceCaptainPlayerId,
        updatedAt: now,
      })
      .where(eq(schema.teams.id, team.id));
  });

  await recordAudit(c, "TEAM_MEMBER_REMOVE", "Team", team.id, {
    before: { playerId },
  });
  return c.json({ ok: true });
});

teamsRouter.delete("/:id", async (c) => {
  const team = await db.query.teams.findFirst({
    where: eq(schema.teams.id, c.req.param("id")),
    with: {
      matches_teamAId: { columns: { id: true } },
      matches_teamBId: { columns: { id: true } },
    },
  });
  if (!team) return fail(c, 404, "NOT_FOUND", "Team not found.");
  if (team.matches_teamAId.length + team.matches_teamBId.length > 0) {
    return fail(
      c,
      409,
      "TEAM_IN_USE",
      "This team is used by a match and cannot be deleted.",
    );
  }

  await db.delete(schema.teams).where(eq(schema.teams.id, team.id));
  await recordAudit(c, "TEAM_DELETE", "Team", team.id, { before: team });
  return c.json({ ok: true });
});
