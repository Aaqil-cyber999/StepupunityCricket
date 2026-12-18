import { Router } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { battingStyleSchema, bowlingStyleSchema, computeStandings } from "@stepup/shared";
import { prisma } from "../lib/prisma.js";
import { loadMatchNumberMap } from "../lib/matchNumber.js";
import { loadSystemSettings, toStandingsMatchFact } from "../lib/standings.js";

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

export const publicTournamentsRouter = Router();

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

function readEditToken(req: { get: (name: string) => string | undefined; query: Record<string, unknown> }): string {
  const header = req.get("x-team-edit-token") ?? "";
  const query = typeof req.query.token === "string" ? req.query.token : "";
  return (header || query).trim();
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

publicTournamentsRouter.post("/my-teams/status", async (req, res, next) => {
  try {
    const parsed = myTeamsStatusInputSchema.safeParse(req.body);
    if (!parsed.success || parsed.data.items.length === 0) {
      return res.json({ items: [] });
    }

    const ids = parsed.data.items.map((item) => item.applicationId);
    const tokenMap = new Map(parsed.data.items.map((item) => [item.applicationId, item.editToken]));

    const rows = await prisma.teamApplication.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        tournamentId: true,
        teamName: true,
        shortName: true,
        status: true,
        teamId: true,
        editToken: true,
        tournament: { select: { slug: true, name: true } },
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

    res.set("Cache-Control", "no-store");
    return res.json({ items });
  } catch (error) {
    return next(error);
  }
});

publicTournamentsRouter.get("/my-team/:applicationId", async (req, res, next) => {
  try {
    const applicationId = String(req.params.applicationId);
    const token = readEditToken(req);
    if (!token) {
      return res.status(401).json({ error: "UNAUTHORIZED", message: "Missing team edit token." });
    }

    const application = await prisma.teamApplication.findUnique({
      where: { id: applicationId },
      include: {
        tournament: {
          select: { id: true, name: true, slug: true, status: true, maxSquadSize: true, playersPerSide: true },
        },
        team: {
          select: { id: true, name: true, shortName: true, logoUrl: true },
        },
      },
    });

    if (!application || !application.editToken || application.editToken !== token) {
      return res.status(403).json({ error: "UNAUTHORIZED", message: "This device does not have permission to edit this team." });
    }

    res.set("Cache-Control", "no-store");
    return res.json({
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
  } catch (error) {
    return next(error);
  }
});

publicTournamentsRouter.patch("/my-team/:applicationId", async (req, res, next) => {
  try {
    const applicationId = String(req.params.applicationId);
    const token = readEditToken(req);
    if (!token) {
      return res.status(401).json({ error: "UNAUTHORIZED", message: "Missing team edit token." });
    }

    const parsed = updateMyTeamInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "INVALID_INPUT",
        message: parsed.error.issues[0]?.message ?? "Please fill in all required team fields.",
      });
    }

    const application = await prisma.teamApplication.findUnique({
      where: { id: applicationId },
      include: {
        tournament: { select: { id: true, status: true, maxSquadSize: true } },
      },
    });

    if (!application || !application.editToken || application.editToken !== token) {
      return res.status(403).json({ error: "UNAUTHORIZED", message: "This device does not have permission to edit this team." });
    }

    if (application.tournament.status !== "REGISTRATION_OPEN") {
      return res.status(409).json({
        error: "REGISTRATION_CLOSED",
        message: "Registration is closed for this tournament. Team details are now view-only.",
      });
    }

    if (application.status === "REJECTED") {
      return res.status(409).json({ error: "REJECTED", message: "This registration was rejected and cannot be edited." });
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

    const duplicateTeam = await prisma.team.findFirst({
      where: {
        tournamentId: application.tournamentId,
        name: { equals: input.teamName, mode: "insensitive" },
        ...(application.teamId ? { id: { not: application.teamId } } : {}),
      },
      select: { id: true },
    });
    if (duplicateTeam) {
      return res.status(409).json({ error: "DUPLICATE_TEAM", message: "A team with this name already exists in this tournament." });
    }

    const duplicateApp = await prisma.teamApplication.findFirst({
      where: {
        tournamentId: application.tournamentId,
        teamName: { equals: input.teamName, mode: "insensitive" },
        status: { in: ["PENDING", "APPROVED"] },
        id: { not: application.id },
      },
      select: { id: true },
    });
    if (duplicateApp) {
      return res.status(409).json({ error: "DUPLICATE_TEAM", message: "Another registration for this team name already exists." });
    }

    const nextCount = 1 + sanitizedPlayers.length;

    await prisma.$transaction(async (tx) => {
      await tx.teamApplication.update({
        where: { id: application.id },
        data: {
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
        },
      });

      if (application.status === "APPROVED" && application.teamId) {
        const team = await tx.team.findUnique({
          where: { id: application.teamId },
          include: { memberships: { orderBy: { id: "asc" }, select: { id: true, playerId: true } } },
        });
        if (team) {
          await tx.team.update({
            where: { id: team.id },
            data: {
              name: input.teamName,
              shortName: normalizedShortName,
              ...(input.teamLogoUrl !== undefined ? { logoUrl: input.teamLogoUrl || null } : {}),
            },
          });

          if (team.captainPlayerId) {
            const capSplit = splitName(input.captainName);
            await tx.player.update({
              where: { id: team.captainPlayerId },
              data: {
                firstName: capSplit.firstName,
                lastName: capSplit.lastName,
                displayName: input.captainDisplayName?.trim() || input.captainName,
                playingRole: input.captainRole,
                battingStyle: input.captainBattingStyle,
                bowlingStyle: input.captainBowlingStyle,
                photoUrl: input.captainPhotoUrl?.trim() || null,
              },
            });
          }

          const existingSquadIds = team.memberships
            .map((m) => m.playerId)
            .filter((pid) => pid !== team.captainPlayerId);

          for (let i = 0; i < sanitizedPlayers.length; i += 1) {
            const entry = sanitizedPlayers[i]!;
            const split = splitName(entry.fullName);
            const existingPlayerId = existingSquadIds[i];
            if (existingPlayerId) {
              await tx.player.update({
                where: { id: existingPlayerId },
                data: {
                  firstName: split.firstName,
                  lastName: split.lastName,
                  displayName: entry.displayName || entry.fullName,
                  playingRole: entry.playingRole,
                  battingStyle: entry.battingStyle,
                  bowlingStyle: entry.bowlingStyle,
                  photoUrl: entry.photoUrl ?? null,
                },
              });
            } else {
              const created = await tx.player.create({
                data: {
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
                },
              });
              await tx.playerRegistration.create({
                data: {
                  tournamentId: application.tournamentId,
                  playerId: created.id,
                  status: "REGISTERED",
                },
              });
              await tx.teamMembership.create({
                data: {
                  teamId: team.id,
                  tournamentId: application.tournamentId,
                  playerId: created.id,
                },
              });
            }
          }
        }
      }
    });

    return res.json({
      ok: true,
      application: {
        id: application.id,
        teamName: input.teamName,
        shortName: normalizedShortName,
        playerCount: nextCount,
        status: application.status,
      },
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/v1/tournaments
 * Public endpoint to list all tournaments for the public website.
 */
publicTournamentsRouter.get("/", async (_req, res, next) => {
  try {
    const items = await prisma.tournament.findMany({
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
      include: {
        _count: {
          select: { teams: true, matches: true, registrations: true },
        },
        teams: {
          select: {
            id: true,
            name: true,
            shortName: true,
            colorHex: true,
          },
        },
      },
    });

    res.set("Cache-Control", "no-store");
    return res.json({ items, total: items.length });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/tournaments/:slug
 * Public endpoint to get tournament details by slug or id.
 */
publicTournamentsRouter.get("/:slug", async (req, res, next) => {
  try {
    const slug = req.params.slug;
    const tournament = await prisma.tournament.findFirst({
      where: {
        OR: [{ slug }, { id: slug }],
      },
      include: {
        _count: {
          select: { teams: true, matches: true, registrations: true },
        },
        teams: {
          select: {
            id: true,
            name: true,
            shortName: true,
            colorHex: true,
          },
        },
        groups: {
          include: {
            teams: {
              include: {
                team: {
                  select: {
                    id: true,
                    name: true,
                    shortName: true,
                    colorHex: true,
                  },
                },
              },
            },
          },
        },
        matches: {
          orderBy: { scheduledAt: "asc" },
          select: {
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
            teamA: {
              select: { id: true, name: true, shortName: true, colorHex: true },
            },
            teamB: {
              select: { id: true, name: true, shortName: true, colorHex: true },
            },
            winner: {
              select: { id: true, name: true, shortName: true },
            },
            innings: {
              select: {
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
      return res.status(404).json({
        error: "NOT_FOUND",
        message: "Tournament not found.",
      });
    }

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

    const groupsWithStandings = tournament.groups.map((group) => {
      const teamIds = group.teams.map((entry) => entry.team.id);
      const names = Object.fromEntries(group.teams.map((entry) => [entry.team.id, entry.team.name]));

      const rows = computeStandings(
        tournament.matches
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

    // Standalone tournaments (no groups) get their own league table so the
    // public page still shows a ladder built from the finalised matches.
    const groupedTeamIds = new Set(
      tournament.groups.flatMap((group) => group.teams.map((entry) => entry.team.id)),
    );
    const ungroupedTeams = tournament.teams.filter(
      (team) => !groupedTeamIds.has(team.id),
    );
    const ungroupedNames = Object.fromEntries(
      ungroupedTeams.map((team) => [team.id, team.name]),
    );
    const leagueRows = publicRows(
      computeStandings(
        tournament.matches
          .filter((match) => !match.groupId)
          .map((match) => toStandingsMatchFact(match)),
        ungroupedTeams.map((team) => team.id),
        standingsConfig,
        ungroupedNames,
      ),
      ungroupedNames,
    );


    const [battingAgg, bowlingAgg] = await Promise.all([
      prisma.battingEntry.groupBy({
        by: ["playerId"],
        where: { match: { tournamentId: tournament.id } },
        _sum: { runs: true },
      }),
      prisma.bowlingEntry.groupBy({
        by: ["playerId"],
        where: { match: { tournamentId: tournament.id } },
        _sum: { wickets: true },
      }),
    ]);

    const playerIds = [
      ...new Set([
        ...battingAgg.map((row) => row.playerId),
        ...bowlingAgg.map((row) => row.playerId),
      ]),
    ];
    const players = await prisma.player.findMany({
      where: { id: { in: playerIds } },
      select: { id: true, firstName: true, lastName: true, displayName: true },
    });
    const playerNames = new Map(
      players.map((player) => [
        player.id,
        player.displayName?.trim() ||
          [player.firstName, player.lastName].filter(Boolean).join(" ").trim(),
      ]),
    );

    const topRunScorers = battingAgg
      .map((row) => ({
        playerId: row.playerId,
        name: playerNames.get(row.playerId) ?? "Unknown",
        runs: row._sum.runs ?? 0,
      }))
      .filter((row) => row.runs > 0)
      .sort((a, b) => b.runs - a.runs)
      .slice(0, 5);

    const topWicketTakers = bowlingAgg
      .map((row) => ({
        playerId: row.playerId,
        name: playerNames.get(row.playerId) ?? "Unknown",
        wickets: row._sum.wickets ?? 0,
      }))
      .filter((row) => row.wickets > 0)
      .sort((a, b) => b.wickets - a.wickets)
      .slice(0, 5);

    const matchNumbers = await loadMatchNumberMap([tournament.id]);

    res.set("Cache-Control", "no-store");
    return res.json({
      ...tournament,
      matches: tournament.matches.map((m) => ({
        ...m,
        matchNumber: matchNumbers.get(m.id) ?? "M-001",
      })),
      groups: groupsWithStandings,
      standings: leagueRows,
      stats: { topRunScorers, topWicketTakers },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/tournaments/:slug/register-team
 * Public endpoint to register a team when tournament registration is open.
 */
publicTournamentsRouter.post("/:slug/register-team", async (req, res, next) => {
  try {
    const parsed = registerTeamInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "INVALID_INPUT",
        message: "Please fill in all required team registration fields.",
        details: parsed.error.flatten(),
      });
    }

    const { slug } = req.params;
    const tournament = await prisma.tournament.findFirst({
      where: { OR: [{ slug }, { id: slug }] },
      select: { id: true, name: true, status: true, maxSquadSize: true },
    });

    if (!tournament) {
      return res.status(404).json({
        error: "NOT_FOUND",
        message: "Tournament not found.",
      });
    }

    if (tournament.status !== "REGISTRATION_OPEN") {
      return res.status(409).json({
        error: "REGISTRATION_CLOSED",
        message: "Registration is closed for this tournament.",
      });
    }

    const input = parsed.data;
    if (input.playerCount > tournament.maxSquadSize) {
      return res.status(400).json({
        error: "INVALID_INPUT",
        message: `Number of players cannot exceed max squad size (${tournament.maxSquadSize}).`,
      });
    }

    const existingTeam = await prisma.team.findFirst({
      where: {
        tournamentId: tournament.id,
        name: { equals: input.teamName, mode: "insensitive" },
      },
      select: { id: true },
    });
    if (existingTeam) {
      return res.status(409).json({
        error: "DUPLICATE_TEAM",
        message: "A team with this name is already registered in this tournament.",
      });
    }

    const existingApplication = await prisma.teamApplication.findFirst({
      where: {
        tournamentId: tournament.id,
        teamName: { equals: input.teamName, mode: "insensitive" },
        OR: [
          { status: "PENDING" },
          { status: "APPROVED", teamId: { not: null } },
        ],
      },
      select: { id: true },
    });
    if (existingApplication) {
      return res.status(409).json({
        error: "DUPLICATE_TEAM",
        message: "An application for this team name already exists in this tournament.",
      });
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

    const editToken = randomUUID();
    const application = await prisma.teamApplication.create({
      data: {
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
      },
    });

    return res.status(201).json({
      ok: true,
      application: {
        id: application.id,
        teamName: application.teamName,
        shortName: application.shortName,
        tournamentId: application.tournamentId,
        playerCount: application.playerCount,
        status: application.status,
        editToken,
      },
    });
  } catch (error) {
    next(error);
  }
});
