import { Router } from "express";
import { computeStandings } from "@stepup/shared";
import { prisma } from "../lib/prisma.js";
import { loadSystemSettings, toStandingsMatchFact } from "../lib/standings.js";

export const publicTournamentsRouter = Router();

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

    res.set("Cache-Control", "no-store");
    return res.json({
      ...tournament,
      groups: groupsWithStandings,
      standings: leagueRows,
      stats: { topRunScorers, topWicketTakers },
    });
  } catch (error) {
    next(error);
  }
});
