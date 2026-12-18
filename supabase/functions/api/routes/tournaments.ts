import { Hono } from "hono";
import { and, asc, desc, eq, ilike, inArray, isNotNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { battingStyleSchema, bowlingStyleSchema, computeStandings } from "@stepup/shared";
import { db, schema } from "../lib/db/client.ts";
import { loadCustomFixtureState } from "../lib/customFixture.ts";
import { loadMatchNumberMap } from "../lib/matchNumber.ts";
import { loadSystemSettings, toStandingsMatchFact } from "../lib/standings.ts";

const playerRegistrationEntrySchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  displayName: z.string().trim().max(80).optional().or(z.literal("")),
  contactNumber: z.string().trim().max(30).optional().or(z.literal("")),
  playingRole: z
    .enum(["BATTER", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"])
    .default("ALL_ROUNDER"),
  battingStyle: battingStyleSchema.default("RIGHT_HAND"),
  bowlingStyle: bowlingStyleSchema.default("NONE"),
  photoUrl: z.string().trim().max(500).optional().or(z.literal("")),
});

const registerTeamInputSchema = z.object({
  teamName: z.string().trim().min(2).max(60),
  shortName: z.string().trim().min(2).max(6).optional().or(z.literal("")),
  captainName: z.string().trim().min(2).max(100),
  captainDisplayName: z.string().trim().max(80).optional().or(z.literal("")),
  contactNumber: z.string().trim().min(5).max(30),
  captainRole: z
    .enum(["BATTER", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"])
    .default("ALL_ROUNDER"),
  captainBattingStyle: battingStyleSchema.default("RIGHT_HAND"),
  captainBowlingStyle: bowlingStyleSchema.default("NONE"),
  captainPhotoUrl: z.string().trim().max(500).optional().or(z.literal("")),
  playerCount: z.coerce.number().int().min(1).max(30),
  players: z.array(playerRegistrationEntrySchema).max(30).optional(),
  playerNames: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
});

export const publicTournamentsRouter = new Hono();

const updateMyTeamInputSchema = z.object({
  teamName: z.string().trim().min(2).max(60),
  shortName: z.string().trim().min(2).max(6).optional().or(z.literal("")),
  captainName: z.string().trim().min(2).max(100),
  captainDisplayName: z.string().trim().max(80).optional().or(z.literal("")),
  contactNumber: z.string().trim().min(5).max(30),
  captainRole: z
    .enum(["BATTER", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"])
    .default("ALL_ROUNDER"),
  captainBattingStyle: battingStyleSchema.default("RIGHT_HAND"),
  captainBowlingStyle: bowlingStyleSchema.default("NONE"),
  captainPhotoUrl: z.string().trim().max(500).optional().or(z.literal("")),
  teamLogoUrl: z.string().trim().max(500).nullable().optional(),
  players: z.array(playerRegistrationEntrySchema).max(30).default([]),
});

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return { firstName: (parts[0] ?? "Player").slice(0, 60), lastName: "-" };
  }
  return {
    firstName: parts[0]!.slice(0, 60),
    lastName: parts.slice(1).join(" ").slice(0, 60),
  };
}

function readEditToken(c: { req: { header: (name: string) => string | undefined; query: (name: string) => string | undefined } }): string {
  return (c.req.header("x-team-edit-token") ?? c.req.query("token") ?? "").trim();
}

const myTeamsStatusInputSchema = z.object({
  items: z
    .array(
      z.object({
        applicationId: z.string().min(1),
        editToken: z.string().min(1),
      }),
    )
    .max(20),
});

publicTournamentsRouter.post("/my-teams/status", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = myTeamsStatusInputSchema.safeParse(body);
  if (!parsed.success || parsed.data.items.length === 0) {
    return c.json({ items: [] });
  }

  const ids = parsed.data.items.map((item) => item.applicationId);
  const tokenMap = new Map(parsed.data.items.map((item) => [item.applicationId, item.editToken]));

  const rows = await db.query.teamApplications.findMany({
    where: inArray(schema.teamApplications.id, ids),
    columns: {
      id: true,
      tournamentId: true,
      teamName: true,
      shortName: true,
      status: true,
      teamId: true,
      editToken: true,
    },
    with: {
      tournament: { columns: { slug: true, name: true } },
    },
  });

  const items = rows
    .filter((row) => row.editToken && tokenMap.get(row.id) === row.editToken)
    .map((row) => ({
      applicationId: row.id,
      tournamentId: row.tournamentId,
      tournamentSlug: row.tournament.slug,
      tournamentName: row.tournament.name,
      teamName: row.teamName,
      shortName: row.shortName,
      status:
        row.status === "APPROVED" && !row.teamId
          ? ("DELETED" as const)
          : row.status,
    }));

  c.header("Cache-Control", "no-store");
  return c.json({ items });
});

publicTournamentsRouter.get("/my-team/:applicationId", async (c) => {
  const applicationId = c.req.param("applicationId");
  const token = readEditToken(c);
  if (!token) {
    return c.json({ error: "UNAUTHORIZED", message: "Missing team edit token." }, 401);
  }

  const application = await db.query.teamApplications.findFirst({
    where: eq(schema.teamApplications.id, applicationId),
    with: {
      tournament: {
        columns: { id: true, name: true, slug: true, status: true, maxSquadSize: true, playersPerSide: true },
      },
      team: {
        columns: { id: true, name: true, shortName: true, logoUrl: true },
      },
    },
  });

  if (!application || !application.editToken || application.editToken !== token) {
    return c.json({ error: "UNAUTHORIZED", message: "This device does not have permission to edit this team." }, 403);
  }

  c.header("Cache-Control", "no-store");
  return c.json({
    application: {
      id: application.id,
      status: application.status,
      tournamentId: application.tournamentId,
      tournament: application.tournament,
      teamName: application.teamName,
      shortName: application.shortName,
      teamLogoUrl: application.team?.logoUrl ?? null,
      teamId: application.teamId,
      captainName: application.captainName,
      captainDisplayName: application.captainDisplayName,
      contactNumber: application.contactNumber,
      captainRole: application.captainRole,
      captainBattingStyle: application.captainBattingStyle,
      captainBowlingStyle: application.captainBowlingStyle,
      captainPhotoUrl: application.captainPhotoUrl,
      playerCount: application.playerCount,
      players: Array.isArray(application.playersJson) ? application.playersJson : [],
      submittedAt: application.submittedAt,
    },
  });
});

publicTournamentsRouter.patch("/my-team/:applicationId", async (c) => {
  const applicationId = c.req.param("applicationId");
  const token = readEditToken(c);
  if (!token) {
    return c.json({ error: "UNAUTHORIZED", message: "Missing team edit token." }, 401);
  }

  const body = await c.req.json().catch(() => null);
  const parsed = updateMyTeamInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Please fill in all required team fields.",
      },
      400,
    );
  }

  const application = await db.query.teamApplications.findFirst({
    where: eq(schema.teamApplications.id, applicationId),
    with: {
      tournament: { columns: { id: true, status: true, maxSquadSize: true } },
    },
  });

  if (!application || !application.editToken || application.editToken !== token) {
    return c.json({ error: "UNAUTHORIZED", message: "This device does not have permission to edit this team." }, 403);
  }

  if (application.tournament.status !== "REGISTRATION_OPEN") {
    return c.json(
      {
        error: "REGISTRATION_CLOSED",
        message: "Registration is closed for this tournament. Team details are now view-only.",
      },
      409,
    );
  }

  if (application.status === "REJECTED") {
    return c.json({ error: "REJECTED", message: "This registration was rejected and cannot be edited." }, 409);
  }

  const input = parsed.data;
  const maxExtra = Math.max(0, application.tournament.maxSquadSize - 1);
  const sanitizedPlayers = input.players
    .filter(
      (p) =>
        p.fullName.trim().length >= 2 &&
        p.fullName.trim().toLowerCase() !== input.captainName.toLowerCase(),
    )
    .slice(0, maxExtra)
    .map((p) => ({
      fullName: p.fullName.trim(),
      displayName: p.displayName?.trim() || null,
      contactNumber: p.contactNumber?.trim() || null,
      playingRole: p.playingRole,
      battingStyle: p.battingStyle,
      bowlingStyle: p.bowlingStyle,
      photoUrl: p.photoUrl?.trim() || null,
    }));

  const normalizedShortName = input.shortName?.trim()
    ? input.shortName.trim().toUpperCase().slice(0, 6)
    : null;

  const duplicateTeam = await db.query.teams.findFirst({
    where: and(
      eq(schema.teams.tournamentId, application.tournamentId),
      ilike(schema.teams.name, input.teamName),
      ...(application.teamId ? [ne(schema.teams.id, application.teamId)] : []),
    ),
    columns: { id: true },
  });
  if (duplicateTeam) {
    return c.json({ error: "DUPLICATE_TEAM", message: "A team with this name already exists in this tournament." }, 409);
  }

  const duplicateApp = await db.query.teamApplications.findFirst({
    where: and(
      eq(schema.teamApplications.tournamentId, application.tournamentId),
      ilike(schema.teamApplications.teamName, input.teamName),
      inArray(schema.teamApplications.status, ["PENDING", "APPROVED"]),
      ne(schema.teamApplications.id, application.id),
    ),
    columns: { id: true },
  });
  if (duplicateApp) {
    return c.json({ error: "DUPLICATE_TEAM", message: "Another registration for this team name already exists." }, 409);
  }

  const now = new Date();
  const nextCount = 1 + sanitizedPlayers.length;

  await db.transaction(async (tx) => {
    await tx
      .update(schema.teamApplications)
      .set({
        teamName: input.teamName,
        shortName: normalizedShortName,
        captainName: input.captainName,
        captainDisplayName: input.captainDisplayName?.trim() || null,
        contactNumber: input.contactNumber,
        captainRole: input.captainRole,
        captainBattingStyle: input.captainBattingStyle,
        captainBowlingStyle: input.captainBowlingStyle,
        captainPhotoUrl: input.captainPhotoUrl?.trim() || null,
        playerCount: nextCount,
        playersJson: sanitizedPlayers,
        updatedAt: now,
      })
      .where(eq(schema.teamApplications.id, application.id));

    if (application.status === "APPROVED" && application.teamId) {
      const team = await tx.query.teams.findFirst({
        where: eq(schema.teams.id, application.teamId),
        with: {
          teamMemberships: {
            orderBy: [asc(schema.teamMemberships.id)],
            columns: { id: true, playerId: true },
          },
        },
      });
      if (team) {
        await tx
          .update(schema.teams)
          .set({
            name: input.teamName,
            shortName: normalizedShortName,
            ...(input.teamLogoUrl !== undefined ? { logoUrl: input.teamLogoUrl || null } : {}),
            updatedAt: now,
          })
          .where(eq(schema.teams.id, team.id));

        if (team.captainPlayerId) {
          const capSplit = splitName(input.captainName);
          await tx
            .update(schema.players)
            .set({
              firstName: capSplit.firstName,
              lastName: capSplit.lastName,
              displayName: input.captainDisplayName?.trim() || input.captainName,
              playingRole: input.captainRole,
              battingStyle: input.captainBattingStyle,
              bowlingStyle: input.captainBowlingStyle,
              photoUrl: input.captainPhotoUrl?.trim() || null,
              updatedAt: now,
            })
            .where(eq(schema.players.id, team.captainPlayerId));
        }

        const existingSquadIds = team.teamMemberships
          .map((m) => m.playerId)
          .filter((pid) => pid !== team.captainPlayerId);

        for (let i = 0; i < sanitizedPlayers.length; i += 1) {
          const entry = sanitizedPlayers[i]!;
          const split = splitName(entry.fullName);
          const existingPlayerId = existingSquadIds[i];
          if (existingPlayerId) {
            await tx
              .update(schema.players)
              .set({
                firstName: split.firstName,
                lastName: split.lastName,
                displayName: entry.displayName || entry.fullName,
                playingRole: entry.playingRole,
                battingStyle: entry.battingStyle,
                bowlingStyle: entry.bowlingStyle,
                photoUrl: entry.photoUrl ?? null,
                updatedAt: now,
              })
              .where(eq(schema.players.id, existingPlayerId));
          } else {
            const playerId = crypto.randomUUID();
            await tx.insert(schema.players).values({
              id: playerId,
              firstName: split.firstName,
              lastName: split.lastName,
              displayName: entry.displayName || entry.fullName,
              playingRole: entry.playingRole,
              battingStyle: entry.battingStyle,
              bowlingStyle: entry.bowlingStyle,
              photoUrl: entry.photoUrl ?? null,
              bio: entry.contactNumber
                ? `Contact: ${entry.contactNumber} | Team: ${input.teamName}`
                : `Team: ${input.teamName}`,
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
              teamId: team.id,
              tournamentId: application.tournamentId,
              playerId,
            });
          }
        }
      }
    }
  });

  return c.json({
    ok: true,
    application: {
      id: application.id,
      teamName: input.teamName,
      shortName: normalizedShortName,
      playerCount: nextCount,
      status: application.status,
    },
  });
});

publicTournamentsRouter.get("/", async (c) => {
  const rows = await db.query.tournaments.findMany({
    orderBy: [desc(schema.tournaments.startDate), desc(schema.tournaments.createdAt)],
    with: {
      teams: {
        columns: { id: true, name: true, shortName: true, colorHex: true },
      },
      matches: { columns: { id: true } },
      playerRegistrations: { columns: { id: true } },
    },
  });

  const items = rows.map(({ matches, playerRegistrations, ...rest }) => ({
    ...rest,
    _count: {
      teams: rest.teams.length,
      matches: matches.length,
      registrations: playerRegistrations.length,
    },
  }));

  c.header("Cache-Control", "no-store");
  return c.json({ items, total: items.length });
});

publicTournamentsRouter.get("/:slug", async (c) => {
  const slug = c.req.param("slug");
  const tournament = await db.query.tournaments.findFirst({
    where: or(eq(schema.tournaments.slug, slug), eq(schema.tournaments.id, slug)),
    with: {
      teams: {
        columns: { id: true, name: true, shortName: true, colorHex: true },
      },
      playerRegistrations: { columns: { id: true } },
      tournamentGroups: {
        with: {
          groupTeams: {
            with: {
              team: {
                columns: { id: true, name: true, shortName: true, colorHex: true },
              },
            },
          },
        },
      },
      matches: {
        orderBy: [asc(schema.matches.scheduledAt)],
        columns: {
          id: true,
          groupId: true,
          stage: true,
          round: true,
          scheduledAt: true,
          venue: true,
          status: true,
          resultType: true,
          winnerTeamId: true,
          teamAId: true,
          teamBId: true,
          resultNote: true,
          draftData: true,
        },
        with: {
          team_teamAId: {
            columns: { id: true, name: true, shortName: true, colorHex: true },
          },
          team_teamBId: {
            columns: { id: true, name: true, shortName: true, colorHex: true },
          },
          team_winnerTeamId: {
            columns: { id: true, name: true, shortName: true },
          },
          innings: {
            columns: {
              battingTeamId: true,
              runs: true,
              wickets: true,
              legalBalls: true,
              ballsUnknown: true,
            },
          },
        },
      },
    },
  });

  if (!tournament) {
    return c.json({ error: "NOT_FOUND", message: "Tournament not found." }, 404);
  }

  const matchNumbers = await loadMatchNumberMap([tournament.id]);
  const mappedMatches = tournament.matches.map((m) => ({
    ...m,
    matchNumber: matchNumbers.get(m.id) ?? "M-001",
    teamA: m.team_teamAId,
    teamB: m.team_teamBId,
    winner: m.team_winnerTeamId,
  }));

  const mappedGroups = tournament.tournamentGroups.map((g) => ({
    ...g,
    teams: g.groupTeams,
  }));

  const settings = await loadSystemSettings();
  const standingsConfig = {
    pointsForWin: tournament.pointsForWin,
    pointsForTie: tournament.pointsForTie,
    pointsForNoResult: tournament.pointsForNoResult,
    nrrEnabled: settings.nrrEnabled,
    countTiedMatchesAsPlayed: settings.countTiedMatchesAsPlayed,
    countNoResultMatchesAsPlayed: settings.countNoResultMatchesAsPlayed,
    playersPerSide: tournament.playersPerSide,
    oversPerInnings: tournament.oversPerInnings,
    ballsPerOver: settings.ballsPerOver,
  };

  const publicRows = (
    rows: ReturnType<typeof computeStandings>,
    names: Record<string, string>,
  ) =>
    rows.map((row) => ({
      teamId: row.teamId,
      teamName: names[row.teamId] ?? "Team",
      played: row.played,
      wins: row.won,
      losses: row.lost,
      tied: row.tied,
      points: row.points,
      nrr: row.nrr,
    }));

  const groupsWithStandings = mappedGroups.map((group) => {
    const teamIds = group.teams.map((entry) => entry.team.id);
    const names = Object.fromEntries(
      group.teams.map((entry) => [entry.team.id, entry.team.name]),
    );
    const rows = computeStandings(
      mappedMatches
        .filter((match) => match.groupId === group.id)
        .map((match) => toStandingsMatchFact(match)),
      teamIds,
      standingsConfig,
      names,
    );
    return {
      ...group,
      standings: publicRows(rows, names),
    };
  });

  const groupedTeamIds = new Set(
    mappedGroups.flatMap((group) => group.teams.map((entry) => entry.team.id)),
  );
  const ungroupedTeams = tournament.teams.filter(
    (team) => !groupedTeamIds.has(team.id),
  );
  const ungroupedNames = Object.fromEntries(
    ungroupedTeams.map((team) => [team.id, team.name]),
  );
  const leagueRows = publicRows(
    computeStandings(
      mappedMatches
        .filter((match) => !match.groupId)
        .map((match) => toStandingsMatchFact(match)),
      ungroupedTeams.map((team) => team.id),
      standingsConfig,
      ungroupedNames,
    ),
    ungroupedNames,
  );

  const matchIds = mappedMatches.map((m) => m.id);
  const [battingAgg, bowlingAgg] =
    matchIds.length > 0
      ? await Promise.all([
          db
            .select({
              playerId: schema.battingEntries.playerId,
              runs: sql<number>`coalesce(sum(${schema.battingEntries.runs}), 0)::int`,
            })
            .from(schema.battingEntries)
            .where(inArray(schema.battingEntries.matchId, matchIds))
            .groupBy(schema.battingEntries.playerId),
          db
            .select({
              playerId: schema.bowlingEntries.playerId,
              wickets: sql<number>`coalesce(sum(${schema.bowlingEntries.wickets}), 0)::int`,
            })
            .from(schema.bowlingEntries)
            .where(inArray(schema.bowlingEntries.matchId, matchIds))
            .groupBy(schema.bowlingEntries.playerId),
        ])
      : [[], []];

  const playerIds = [
    ...new Set([
      ...battingAgg.map((row) => row.playerId),
      ...bowlingAgg.map((row) => row.playerId),
    ]),
  ];
  const playerRows =
    playerIds.length > 0
      ? await db
          .select({
            id: schema.players.id,
            firstName: schema.players.firstName,
            lastName: schema.players.lastName,
            displayName: schema.players.displayName,
          })
          .from(schema.players)
          .where(inArray(schema.players.id, playerIds))
      : [];

  const playerNames = new Map(
    playerRows.map((player) => [
      player.id,
      player.displayName?.trim() ||
        [player.firstName, player.lastName].filter(Boolean).join(" ").trim(),
    ]),
  );

  const topRunScorers = battingAgg
    .map((row) => ({
      playerId: row.playerId,
      name: playerNames.get(row.playerId) ?? "Unknown",
      runs: Number(row.runs ?? 0),
    }))
    .filter((row) => row.runs > 0)
    .sort((a, b) => b.runs - a.runs)
    .slice(0, 5);

  const topWicketTakers = bowlingAgg
    .map((row) => ({
      playerId: row.playerId,
      name: playerNames.get(row.playerId) ?? "Unknown",
      wickets: Number(row.wickets ?? 0),
    }))
    .filter((row) => row.wickets > 0)
    .sort((a, b) => b.wickets - a.wickets)
    .slice(0, 5);

  const {
    playerRegistrations,
    tournamentGroups: _tg,
    matches: _m,
    ...rest
  } = tournament;

  c.header("Cache-Control", "no-store");
  return c.json({
    ...rest,
    _count: {
      teams: tournament.teams.length,
      matches: mappedMatches.length,
      registrations: playerRegistrations.length,
    },
    groups: groupsWithStandings,
    matches: mappedMatches,
    standings: leagueRows,
    stats: { topRunScorers, topWicketTakers },
  });
});

publicTournamentsRouter.post("/:slug/register-team", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = registerTeamInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: "INVALID_INPUT",
        message: "Please fill in all required team registration fields.",
        details: parsed.error.flatten(),
      },
      400,
    );
  }

  const slug = c.req.param("slug");
  const tournament = await db.query.tournaments.findFirst({
    where: or(eq(schema.tournaments.slug, slug), eq(schema.tournaments.id, slug)),
    columns: { id: true, name: true, status: true, maxSquadSize: true },
  });

  if (!tournament) {
    return c.json({ error: "NOT_FOUND", message: "Tournament not found." }, 404);
  }

  if (tournament.status !== "REGISTRATION_OPEN") {
    return c.json(
      {
        error: "REGISTRATION_CLOSED",
        message: "Registration is closed for this tournament.",
      },
      409,
    );
  }

  const input = parsed.data;
  if (input.playerCount > tournament.maxSquadSize) {
    return c.json(
      {
        error: "INVALID_INPUT",
        message: `Number of players cannot exceed max squad size (${tournament.maxSquadSize}).`,
      },
      400,
    );
  }

  const existingTeam = await db.query.teams.findFirst({
    where: and(
      eq(schema.teams.tournamentId, tournament.id),
      ilike(schema.teams.name, input.teamName),
    ),
    columns: { id: true },
  });
  if (existingTeam) {
    return c.json(
      {
        error: "DUPLICATE_TEAM",
        message: "A team with this name is already registered in this tournament.",
      },
      409,
    );
  }

  const existingApp = await db.query.teamApplications.findFirst({
    where: and(
      eq(schema.teamApplications.tournamentId, tournament.id),
      ilike(schema.teamApplications.teamName, input.teamName),
      or(
        eq(schema.teamApplications.status, "PENDING"),
        and(
          eq(schema.teamApplications.status, "APPROVED"),
          isNotNull(schema.teamApplications.teamId),
        ),
      ),
    ),
    columns: { id: true },
  });
  if (existingApp) {
    return c.json(
      {
        error: "DUPLICATE_TEAM",
        message: "An application for this team name already exists in this tournament.",
      },
      409,
    );
  }

  const normalizedShortName = input.shortName?.trim()
    ? input.shortName.trim().toUpperCase().slice(0, 6)
    : null;

  const structuredPlayers =
    input.players && input.players.length > 0
      ? input.players
      : (input.playerNames ?? []).map((name) => ({
          fullName: name,
          displayName: "",
          contactNumber: "",
          playingRole: "ALL_ROUNDER" as const,
          battingStyle: "RIGHT_HAND" as const,
          bowlingStyle: "NONE" as const,
          photoUrl: "",
        }));

  const sanitizedPlayers = structuredPlayers
    .filter(
      (p) =>
        p.fullName.trim().length >= 2 &&
        p.fullName.trim().toLowerCase() !== input.captainName.toLowerCase(),
    )
    .slice(0, Math.max(0, tournament.maxSquadSize - 1))
    .map((p) => ({
      fullName: p.fullName.trim(),
      displayName: p.displayName?.trim() || null,
      contactNumber: p.contactNumber?.trim() || null,
      playingRole: p.playingRole,
      battingStyle: p.battingStyle,
      bowlingStyle: p.bowlingStyle,
      photoUrl: p.photoUrl?.trim() || null,
    }));

  const appId = crypto.randomUUID();
  const editToken = crypto.randomUUID();
  const now = new Date();
  await db.insert(schema.teamApplications).values({
    id: appId,
    tournamentId: tournament.id,
    teamName: input.teamName,
    shortName: normalizedShortName,
    captainName: input.captainName,
    captainDisplayName: input.captainDisplayName?.trim() || null,
    contactNumber: input.contactNumber,
    captainRole: input.captainRole,
    captainBattingStyle: input.captainBattingStyle,
    captainBowlingStyle: input.captainBowlingStyle,
    captainPhotoUrl: input.captainPhotoUrl?.trim() || null,
    playerCount: input.playerCount,
    playersJson: sanitizedPlayers,
    editToken,
    status: "PENDING",
    updatedAt: now,
  });

  return c.json(
    {
      ok: true,
      application: {
        id: appId,
        teamName: input.teamName,
        shortName: normalizedShortName,
        tournamentId: tournament.id,
        playerCount: input.playerCount,
        status: "PENDING",
        editToken,
      },
    },
    201,
  );
});

publicTournamentsRouter.get("/:slug/custom-fixture", async (c) => {
  const slug = c.req.param("slug");
  const tournament = await db.query.tournaments.findFirst({
    where: eq(schema.tournaments.slug, slug),
    columns: { id: true },
  });
  if (!tournament) {
    return c.json({ error: "NOT_FOUND", message: "Tournament not found." }, 404);
  }
  const state = await loadCustomFixtureState(tournament.id, { syncRound3: true });
  if (!state) {
    return c.json({ error: "NOT_FOUND", message: "Tournament not found." }, 404);
  }
  c.header("Cache-Control", "no-store");
  return c.json(state);
});
