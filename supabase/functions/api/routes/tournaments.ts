import { Hono } from "hono";
import { asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { computeStandings } from "@stepup/shared";
import { db, schema } from "../lib/db/client.ts";
import { loadSystemSettings, toStandingsMatchFact } from "../lib/standings.ts";

export const publicTournamentsRouter = new Hono();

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

  const mappedMatches = tournament.matches.map((m) => ({
    ...m,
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
