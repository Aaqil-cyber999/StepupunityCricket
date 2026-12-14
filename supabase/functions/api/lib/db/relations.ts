import { relations } from "drizzle-orm/relations";
import { users, systemSettings, tournaments, matches, matchRevisions, auditLogs, teams, players, playerRegistrations, teamMemberships, matchPlayers, playerApplications, teamApplications, tournamentGroups, groupTeams, innings, battingEntries, bowlingEntries, awards, playerStatCache } from "./schema.ts";

export const systemSettingsRelations = relations(systemSettings, ({one}) => ({
	user: one(users, {
		fields: [systemSettings.updatedById],
		references: [users.id]
	}),
}));

export const usersRelations = relations(users, ({many}) => ({
	systemSettings: many(systemSettings),
	tournaments: many(tournaments),
	matchRevisions: many(matchRevisions),
	auditLogs: many(auditLogs),
	matches_finalizedById: many(matches, {
		relationName: "matches_finalizedById_users_id"
	}),
	matches_correctedById: many(matches, {
		relationName: "matches_correctedById_users_id"
	}),
	matches_resultOverriddenById: many(matches, {
		relationName: "matches_resultOverriddenById_users_id"
	}),
	awards: many(awards),
}));

export const tournamentsRelations = relations(tournaments, ({one, many}) => ({
	user: one(users, {
		fields: [tournaments.createdById],
		references: [users.id]
	}),
	teams: many(teams),
	teamApplications: many(teamApplications),
	playerRegistrations: many(playerRegistrations),
	teamMemberships: many(teamMemberships),
	tournamentGroups: many(tournamentGroups),
	matches: many(matches),
	awards: many(awards),
}));

export const matchRevisionsRelations = relations(matchRevisions, ({one}) => ({
	match: one(matches, {
		fields: [matchRevisions.matchId],
		references: [matches.id]
	}),
	user: one(users, {
		fields: [matchRevisions.createdById],
		references: [users.id]
	}),
}));

export const matchesRelations = relations(matches, ({one, many}) => ({
	matchRevisions: many(matchRevisions),
	matchPlayers: many(matchPlayers),
	tournament: one(tournaments, {
		fields: [matches.tournamentId],
		references: [tournaments.id]
	}),
	team_teamAId: one(teams, {
		fields: [matches.teamAId],
		references: [teams.id],
		relationName: "matches_teamAId_teams_id"
	}),
	team_teamBId: one(teams, {
		fields: [matches.teamBId],
		references: [teams.id],
		relationName: "matches_teamBId_teams_id"
	}),
	team_tossWonByTeamId: one(teams, {
		fields: [matches.tossWonByTeamId],
		references: [teams.id],
		relationName: "matches_tossWonByTeamId_teams_id"
	}),
	team_winnerTeamId: one(teams, {
		fields: [matches.winnerTeamId],
		references: [teams.id],
		relationName: "matches_winnerTeamId_teams_id"
	}),
	player: one(players, {
		fields: [matches.playerOfMatchId],
		references: [players.id]
	}),
	user_finalizedById: one(users, {
		fields: [matches.finalizedById],
		references: [users.id],
		relationName: "matches_finalizedById_users_id"
	}),
	user_correctedById: one(users, {
		fields: [matches.correctedById],
		references: [users.id],
		relationName: "matches_correctedById_users_id"
	}),
	user_resultOverriddenById: one(users, {
		fields: [matches.resultOverriddenById],
		references: [users.id],
		relationName: "matches_resultOverriddenById_users_id"
	}),
	tournamentGroup: one(tournamentGroups, {
		fields: [matches.groupId],
		references: [tournamentGroups.id]
	}),
	innings: many(innings),
	battingEntries: many(battingEntries),
	bowlingEntries: many(bowlingEntries),
	awards: many(awards),
}));

export const auditLogsRelations = relations(auditLogs, ({one}) => ({
	user: one(users, {
		fields: [auditLogs.actorId],
		references: [users.id]
	}),
}));

export const teamsRelations = relations(teams, ({one, many}) => ({
	tournament: one(tournaments, {
		fields: [teams.tournamentId],
		references: [tournaments.id]
	}),
	player_captainPlayerId: one(players, {
		fields: [teams.captainPlayerId],
		references: [players.id],
		relationName: "teams_captainPlayerId_players_id"
	}),
	player_viceCaptainPlayerId: one(players, {
		fields: [teams.viceCaptainPlayerId],
		references: [players.id],
		relationName: "teams_viceCaptainPlayerId_players_id"
	}),
	teamMemberships: many(teamMemberships),
	matchPlayers: many(matchPlayers),
	groupTeams: many(groupTeams),
	matches_teamAId: many(matches, {
		relationName: "matches_teamAId_teams_id"
	}),
	matches_teamBId: many(matches, {
		relationName: "matches_teamBId_teams_id"
	}),
	matches_tossWonByTeamId: many(matches, {
		relationName: "matches_tossWonByTeamId_teams_id"
	}),
	matches_winnerTeamId: many(matches, {
		relationName: "matches_winnerTeamId_teams_id"
	}),
	innings_battingTeamId: many(innings, {
		relationName: "innings_battingTeamId_teams_id"
	}),
	innings_bowlingTeamId: many(innings, {
		relationName: "innings_bowlingTeamId_teams_id"
	}),
	battingEntries: many(battingEntries),
	bowlingEntries: many(bowlingEntries),
}));

export const playersRelations = relations(players, ({one, many}) => ({
	teams_captainPlayerId: many(teams, {
		relationName: "teams_captainPlayerId_players_id"
	}),
	teams_viceCaptainPlayerId: many(teams, {
		relationName: "teams_viceCaptainPlayerId_players_id"
	}),
	player: one(players, {
		fields: [players.mergedIntoId],
		references: [players.id],
		relationName: "players_mergedIntoId_players_id"
	}),
	players: many(players, {
		relationName: "players_mergedIntoId_players_id"
	}),
	playerRegistrations: many(playerRegistrations),
	teamMemberships: many(teamMemberships),
	matchPlayers: many(matchPlayers),
	playerApplications: many(playerApplications),
	matches: many(matches),
	battingEntries_playerId: many(battingEntries, {
		relationName: "battingEntries_playerId_players_id"
	}),
	battingEntries_bowlerId: many(battingEntries, {
		relationName: "battingEntries_bowlerId_players_id"
	}),
	battingEntries_fielderId: many(battingEntries, {
		relationName: "battingEntries_fielderId_players_id"
	}),
	battingEntries_secondFielderId: many(battingEntries, {
		relationName: "battingEntries_secondFielderId_players_id"
	}),
	bowlingEntries: many(bowlingEntries),
	awards: many(awards),
	playerStatCaches: many(playerStatCache),
}));

export const playerRegistrationsRelations = relations(playerRegistrations, ({one}) => ({
	tournament: one(tournaments, {
		fields: [playerRegistrations.tournamentId],
		references: [tournaments.id]
	}),
	player: one(players, {
		fields: [playerRegistrations.playerId],
		references: [players.id]
	}),
}));

export const teamMembershipsRelations = relations(teamMemberships, ({one}) => ({
	team: one(teams, {
		fields: [teamMemberships.teamId],
		references: [teams.id]
	}),
	tournament: one(tournaments, {
		fields: [teamMemberships.tournamentId],
		references: [tournaments.id]
	}),
	player: one(players, {
		fields: [teamMemberships.playerId],
		references: [players.id]
	}),
}));

export const matchPlayersRelations = relations(matchPlayers, ({one}) => ({
	match: one(matches, {
		fields: [matchPlayers.matchId],
		references: [matches.id]
	}),
	team: one(teams, {
		fields: [matchPlayers.teamId],
		references: [teams.id]
	}),
	player: one(players, {
		fields: [matchPlayers.playerId],
		references: [players.id]
	}),
}));

export const playerApplicationsRelations = relations(playerApplications, ({one}) => ({
	player: one(players, {
		fields: [playerApplications.playerId],
		references: [players.id]
	}),
}));

export const teamApplicationsRelations = relations(teamApplications, ({one}) => ({
	tournament: one(tournaments, {
		fields: [teamApplications.tournamentId],
		references: [tournaments.id]
	}),
	team: one(teams, {
		fields: [teamApplications.teamId],
		references: [teams.id]
	}),
}));

export const tournamentGroupsRelations = relations(tournamentGroups, ({one, many}) => ({
	tournament: one(tournaments, {
		fields: [tournamentGroups.tournamentId],
		references: [tournaments.id]
	}),
	groupTeams: many(groupTeams),
	matches: many(matches),
}));

export const groupTeamsRelations = relations(groupTeams, ({one}) => ({
	tournamentGroup: one(tournamentGroups, {
		fields: [groupTeams.groupId],
		references: [tournamentGroups.id]
	}),
	team: one(teams, {
		fields: [groupTeams.teamId],
		references: [teams.id]
	}),
}));

export const inningsRelations = relations(innings, ({one, many}) => ({
	match: one(matches, {
		fields: [innings.matchId],
		references: [matches.id]
	}),
	team_battingTeamId: one(teams, {
		fields: [innings.battingTeamId],
		references: [teams.id],
		relationName: "innings_battingTeamId_teams_id"
	}),
	team_bowlingTeamId: one(teams, {
		fields: [innings.bowlingTeamId],
		references: [teams.id],
		relationName: "innings_bowlingTeamId_teams_id"
	}),
	battingEntries: many(battingEntries),
	bowlingEntries: many(bowlingEntries),
}));

export const battingEntriesRelations = relations(battingEntries, ({one}) => ({
	match: one(matches, {
		fields: [battingEntries.matchId],
		references: [matches.id]
	}),
	inning: one(innings, {
		fields: [battingEntries.inningsId],
		references: [innings.id]
	}),
	team: one(teams, {
		fields: [battingEntries.teamId],
		references: [teams.id]
	}),
	player_playerId: one(players, {
		fields: [battingEntries.playerId],
		references: [players.id],
		relationName: "battingEntries_playerId_players_id"
	}),
	player_bowlerId: one(players, {
		fields: [battingEntries.bowlerId],
		references: [players.id],
		relationName: "battingEntries_bowlerId_players_id"
	}),
	player_fielderId: one(players, {
		fields: [battingEntries.fielderId],
		references: [players.id],
		relationName: "battingEntries_fielderId_players_id"
	}),
	player_secondFielderId: one(players, {
		fields: [battingEntries.secondFielderId],
		references: [players.id],
		relationName: "battingEntries_secondFielderId_players_id"
	}),
}));

export const bowlingEntriesRelations = relations(bowlingEntries, ({one}) => ({
	match: one(matches, {
		fields: [bowlingEntries.matchId],
		references: [matches.id]
	}),
	inning: one(innings, {
		fields: [bowlingEntries.inningsId],
		references: [innings.id]
	}),
	team: one(teams, {
		fields: [bowlingEntries.teamId],
		references: [teams.id]
	}),
	player: one(players, {
		fields: [bowlingEntries.playerId],
		references: [players.id]
	}),
}));

export const awardsRelations = relations(awards, ({one}) => ({
	tournament: one(tournaments, {
		fields: [awards.tournamentId],
		references: [tournaments.id]
	}),
	match: one(matches, {
		fields: [awards.matchId],
		references: [matches.id]
	}),
	player: one(players, {
		fields: [awards.playerId],
		references: [players.id]
	}),
	user: one(users, {
		fields: [awards.createdById],
		references: [users.id]
	}),
}));

export const playerStatCacheRelations = relations(playerStatCache, ({one}) => ({
	player: one(players, {
		fields: [playerStatCache.playerId],
		references: [players.id]
	}),
}));
