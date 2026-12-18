import { pgTable, varchar, timestamp, text, integer, uniqueIndex, index, boolean, foreignKey, jsonb, check, date, pgEnum } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const applicationStatus = pgEnum("ApplicationStatus", ['PENDING', 'APPROVED', 'REJECTED'])
export const awardType = pgEnum("AwardType", ['PLAYER_OF_MATCH', 'PLAYER_OF_TOURNAMENT', 'BEST_BATTER', 'BEST_BOWLER', 'BEST_FIELDER', 'CUSTOM'])
export const battingStyle = pgEnum("BattingStyle", ['RIGHT_HAND', 'LEFT_HAND'])
export const bowlingStyle = pgEnum("BowlingStyle", ['NONE', 'RIGHT_ARM_MEDIUM', 'RIGHT_ARM_FAST', 'RIGHT_ARM_OFF_BREAK', 'RIGHT_ARM_LEG_BREAK', 'LEFT_ARM_MEDIUM', 'LEFT_ARM_FAST', 'LEFT_ARM_ORTHODOX', 'RIGHT_ARM', 'LEFT_ARM'])
export const dataCompleteness = pgEnum("DataCompleteness", ['FULL', 'TOTALS_ONLY', 'PARTIAL'])
export const dismissalType = pgEnum("DismissalType", ['NOT_OUT', 'BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET', 'RETIRED_HURT', 'RETIRED_OUT', 'OBSTRUCTING', 'TIMED_OUT', 'DID_NOT_BAT'])
export const inningsMode = pgEnum("InningsMode", ['FULL', 'TOTALS_ONLY'])
export const marginType = pgEnum("MarginType", ['RUNS', 'WICKETS'])
export const matchStage = pgEnum("MatchStage", ['LEAGUE', 'ROUND_OF_16', 'QUARTER', 'SEMI', 'FINAL', 'OTHER'])
export const matchStatus = pgEnum("MatchStatus", ['SCHEDULED', 'LIVE', 'COMPLETED', 'ABANDONED', 'CANCELLED', 'NO_RESULT'])
export const playingRole = pgEnum("PlayingRole", ['BATTER', 'BOWLER', 'ALL_ROUNDER', 'WICKET_KEEPER'])
export const registrationStatus = pgEnum("RegistrationStatus", ['REGISTERED', 'WITHDRAWN'])
export const resultType = pgEnum("ResultType", ['WIN', 'TIE', 'NO_RESULT', 'ABANDONED', 'FORFEIT', 'SUPER_OVER'])
export const tossDecision = pgEnum("TossDecision", ['BAT', 'BOWL'])
export const tournamentStatus = pgEnum("TournamentStatus", ['DRAFT', 'REGISTRATION_OPEN', 'TEAMS_PENDING', 'TEAMS_CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'POSTPONED', 'CANCELLED'])
export const userRole = pgEnum("UserRole", ['ADMIN', 'SUPER_ADMIN'])


export const users = pgTable("users", {
	id: text().primaryKey().notNull(),
	email: varchar({ length: 200 }).notNull(),
	passwordHash: text("password_hash").notNull(),
	name: varchar({ length: 120 }).notNull(),
	role: userRole().default('ADMIN').notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	mustChangePassword: boolean("must_change_password").default(true).notNull(),
	lastLoginAt: timestamp("last_login_at", { precision: 3, withTimezone: true, mode: 'date' }),
	passwordChangedAt: timestamp("password_changed_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	failedLoginCount: integer("failed_login_count").default(0).notNull(),
	lockedUntil: timestamp("locked_until", { precision: 3, withTimezone: true, mode: 'date' }),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, withTimezone: true, mode: 'date' }).notNull(),
}, (table) => [
	uniqueIndex("users_email_key").using("btree", table.email.asc().nullsLast().op("text_ops")),
	uniqueIndex("users_email_lower_key").using("btree", sql`lower((email)::text)`),
	index("users_is_active_idx").using("btree", table.isActive.asc().nullsLast().op("bool_ops")),
	index("users_role_idx").using("btree", table.role.asc().nullsLast().op("enum_ops")),
]);

export const systemSettings = pgTable("system_settings", {
	key: varchar({ length: 80 }).primaryKey().notNull(),
	value: jsonb().notNull(),
	updatedById: text("updated_by_id"),
	updatedAt: timestamp("updated_at", { precision: 3, withTimezone: true, mode: 'date' }).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.updatedById],
			foreignColumns: [users.id],
			name: "system_settings_updated_by_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);

export const tournaments = pgTable("tournaments", {
	id: text().primaryKey().notNull(),
	name: varchar({ length: 120 }).notNull(),
	slug: varchar({ length: 140 }).notNull(),
	status: tournamentStatus().default('DRAFT').notNull(),
	startDate: timestamp("start_date", { precision: 3, withTimezone: true, mode: 'date' }).notNull(),
	endDate: timestamp("end_date", { precision: 3, withTimezone: true, mode: 'date' }),
	venue: varchar({ length: 160 }).notNull(),
	oversPerInnings: integer("overs_per_innings").default(20).notNull(),
	playersPerSide: integer("players_per_side").default(11).notNull(),
	maxSquadSize: integer("max_squad_size").default(15).notNull(),
	maxTeams: integer("max_teams"),
	pointsForWin: integer("points_for_win").default(2).notNull(),
	pointsForTie: integer("points_for_tie").default(1).notNull(),
	pointsForNoResult: integer("points_for_no_result").default(0).notNull(),
	notes: varchar({ length: 4000 }),
	statusReason: varchar("status_reason", { length: 500 }),
	createdById: text("created_by_id"),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, withTimezone: true, mode: 'date' }).notNull(),
	knockoutTeams: integer("knockout_teams").default(0).notNull(),
}, (table) => [
	uniqueIndex("tournaments_slug_key").using("btree", table.slug.asc().nullsLast().op("text_ops")),
	index("tournaments_start_date_idx").using("btree", table.startDate.asc().nullsLast().op("timestamptz_ops")),
	index("tournaments_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	foreignKey({
			columns: [table.createdById],
			foreignColumns: [users.id],
			name: "tournaments_created_by_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	check("tournaments_overs_range", sql`(overs_per_innings >= 1) AND (overs_per_innings <= 90)`),
	check("tournaments_players_range", sql`(players_per_side >= 2) AND (players_per_side <= 15)`),
	check("tournaments_squad_range", sql`(max_squad_size >= 2) AND (max_squad_size <= 30)`),
	check("tournaments_dates", sql`(end_date IS NULL) OR (end_date >= start_date)`),
	check("tournaments_points_nonnegative", sql`(points_for_win >= 0) AND (points_for_tie >= 0) AND (points_for_no_result >= 0)`),
	check("tournaments_knockout_teams", sql`knockout_teams = ANY (ARRAY[0, 2, 4, 8, 16])`),
]);

export const matchRevisions = pgTable("match_revisions", {
	id: text().primaryKey().notNull(),
	matchId: text("match_id").notNull(),
	version: integer().notNull(),
	reason: varchar({ length: 1000 }).notNull(),
	snapshot: jsonb().notNull(),
	createdById: text("created_by_id"),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("match_revisions_match_id_created_at_idx").using("btree", table.matchId.asc().nullsLast().op("text_ops"), table.createdAt.asc().nullsLast().op("text_ops")),
	uniqueIndex("match_revisions_match_id_version_key").using("btree", table.matchId.asc().nullsLast().op("text_ops"), table.version.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.matchId],
			foreignColumns: [matches.id],
			name: "match_revisions_match_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.createdById],
			foreignColumns: [users.id],
			name: "match_revisions_created_by_id_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
]);

export const auditLogs = pgTable("audit_logs", {
	id: text().primaryKey().notNull(),
	actorId: text("actor_id"),
	actorEmail: varchar("actor_email", { length: 200 }),
	action: varchar({ length: 80 }).notNull(),
	entityType: varchar("entity_type", { length: 60 }).notNull(),
	entityId: varchar("entity_id", { length: 80 }).notNull(),
	reason: varchar({ length: 1000 }),
	before: jsonb(),
	after: jsonb(),
	ip: varchar({ length: 64 }),
	userAgent: varchar("user_agent", { length: 300 }),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("audit_logs_actor_id_idx").using("btree", table.actorId.asc().nullsLast().op("text_ops")),
	index("audit_logs_created_at_idx").using("btree", table.createdAt.asc().nullsLast().op("timestamptz_ops")),
	index("audit_logs_entity_type_entity_id_idx").using("btree", table.entityType.asc().nullsLast().op("text_ops"), table.entityId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.actorId],
			foreignColumns: [users.id],
			name: "audit_logs_actor_id_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
]);

export const teams = pgTable("teams", {
	id: text().primaryKey().notNull(),
	tournamentId: text("tournament_id").notNull(),
	name: varchar({ length: 60 }).notNull(),
	shortName: varchar("short_name", { length: 6 }),
	colorHex: varchar("color_hex", { length: 7 }).default('#22c55e').notNull(),
	logoUrl: text("logo_url"),
	captainPlayerId: text("captain_player_id"),
	viceCaptainPlayerId: text("vice_captain_player_id"),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, withTimezone: true, mode: 'date' }).notNull(),
}, (table) => [
	index("teams_captain_player_id_idx").using("btree", table.captainPlayerId.asc().nullsLast().op("text_ops")),
	index("teams_tournament_id_idx").using("btree", table.tournamentId.asc().nullsLast().op("text_ops")),
	uniqueIndex("teams_tournament_id_name_key").using("btree", table.tournamentId.asc().nullsLast().op("text_ops"), table.name.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tournamentId],
			foreignColumns: [tournaments.id],
			name: "teams_tournament_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.captainPlayerId],
			foreignColumns: [players.id],
			name: "teams_captain_player_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	foreignKey({
			columns: [table.viceCaptainPlayerId],
			foreignColumns: [players.id],
			name: "teams_vice_captain_player_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	check("teams_colour_hex", sql`(color_hex)::text ~ '^#[0-9a-fA-F]{6}$'::text`),
]);

export const players = pgTable("players", {
	id: text().primaryKey().notNull(),
	firstName: varchar("first_name", { length: 60 }).notNull(),
	lastName: varchar("last_name", { length: 60 }).notNull(),
	displayName: varchar("display_name", { length: 80 }),
	playingRole: playingRole("playing_role").notNull(),
	battingStyle: battingStyle("batting_style").notNull(),
	bowlingStyle: bowlingStyle("bowling_style").default('NONE').notNull(),
	dateOfBirth: date("date_of_birth"),
	bio: varchar({ length: 2000 }),
	photoUrl: varchar("photo_url", { length: 500 }),
	isActive: boolean("is_active").default(true).notNull(),
	mergedIntoId: text("merged_into_id"),
	mergedAt: timestamp("merged_at", { precision: 3, withTimezone: true, mode: 'date' }),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, withTimezone: true, mode: 'date' }).notNull(),
}, (table) => [
	index("players_is_active_idx").using("btree", table.isActive.asc().nullsLast().op("bool_ops")),
	index("players_last_name_first_name_idx").using("btree", table.lastName.asc().nullsLast().op("text_ops"), table.firstName.asc().nullsLast().op("text_ops")),
	index("players_merged_into_id_idx").using("btree", table.mergedIntoId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.mergedIntoId],
			foreignColumns: [table.id],
			name: "players_merged_into_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	check("players_dob_past", sql`(date_of_birth IS NULL) OR (date_of_birth <= CURRENT_DATE)`),
	check("players_not_merged_into_self", sql`(merged_into_id IS NULL) OR (merged_into_id <> id)`),
]);

export const playerRegistrations = pgTable("player_registrations", {
	id: text().primaryKey().notNull(),
	tournamentId: text("tournament_id").notNull(),
	playerId: text("player_id").notNull(),
	status: registrationStatus().default('REGISTERED').notNull(),
	skillRating: integer("skill_rating"),
	registeredAt: timestamp("registered_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	withdrawnAt: timestamp("withdrawn_at", { precision: 3, withTimezone: true, mode: 'date' }),
	reason: varchar({ length: 500 }),
}, (table) => [
	index("player_registrations_player_id_idx").using("btree", table.playerId.asc().nullsLast().op("text_ops")),
	uniqueIndex("player_registrations_tournament_id_player_id_key").using("btree", table.tournamentId.asc().nullsLast().op("text_ops"), table.playerId.asc().nullsLast().op("text_ops")),
	index("player_registrations_tournament_id_status_idx").using("btree", table.tournamentId.asc().nullsLast().op("enum_ops"), table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tournamentId],
			foreignColumns: [tournaments.id],
			name: "player_registrations_tournament_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.playerId],
			foreignColumns: [players.id],
			name: "player_registrations_player_id_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	check("registrations_rating_range", sql`(skill_rating IS NULL) OR ((skill_rating >= 1) AND (skill_rating <= 5))`),
]);

export const teamMemberships = pgTable("team_memberships", {
	id: text().primaryKey().notNull(),
	teamId: text("team_id").notNull(),
	tournamentId: text("tournament_id").notNull(),
	playerId: text("player_id").notNull(),
	joinedAt: timestamp("joined_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	leftAt: timestamp("left_at", { precision: 3, withTimezone: true, mode: 'date' }),
	reason: varchar({ length: 500 }),
}, (table) => [
	uniqueIndex("team_memberships_one_active_squad").using("btree", table.tournamentId.asc().nullsLast().op("text_ops"), table.playerId.asc().nullsLast().op("text_ops")).where(sql`(left_at IS NULL)`),
	index("team_memberships_player_id_idx").using("btree", table.playerId.asc().nullsLast().op("text_ops")),
	uniqueIndex("team_memberships_team_id_player_id_key").using("btree", table.teamId.asc().nullsLast().op("text_ops"), table.playerId.asc().nullsLast().op("text_ops")),
	index("team_memberships_tournament_id_player_id_idx").using("btree", table.tournamentId.asc().nullsLast().op("text_ops"), table.playerId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.teamId, table.tournamentId],
			foreignColumns: [teams.id, teams.tournamentId],
			name: "team_memberships_team_id_tournament_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.tournamentId],
			foreignColumns: [tournaments.id],
			name: "team_memberships_tournament_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.playerId],
			foreignColumns: [players.id],
			name: "team_memberships_player_id_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	check("memberships_window", sql`(left_at IS NULL) OR (left_at >= joined_at)`),
]);

export const matchPlayers = pgTable("match_players", {
	id: text().primaryKey().notNull(),
	matchId: text("match_id").notNull(),
	teamId: text("team_id").notNull(),
	playerId: text("player_id").notNull(),
	battingOrder: integer("batting_order"),
	isCaptain: boolean("is_captain").default(false).notNull(),
	isWicketkeeper: boolean("is_wicketkeeper").default(false).notNull(),
	didNotBat: boolean("did_not_bat").default(false).notNull(),
	isSubstitute: boolean("is_substitute").default(false).notNull(),
}, (table) => [
	uniqueIndex("match_players_match_id_player_id_key").using("btree", table.matchId.asc().nullsLast().op("text_ops"), table.playerId.asc().nullsLast().op("text_ops")),
	index("match_players_match_id_team_id_idx").using("btree", table.matchId.asc().nullsLast().op("text_ops"), table.teamId.asc().nullsLast().op("text_ops")),
	index("match_players_player_id_idx").using("btree", table.playerId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.matchId],
			foreignColumns: [matches.id],
			name: "match_players_match_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.teamId],
			foreignColumns: [teams.id],
			name: "match_players_team_id_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.playerId],
			foreignColumns: [players.id],
			name: "match_players_player_id_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	check("match_players_order_positive", sql`(batting_order IS NULL) OR (batting_order >= 1)`),
]);

export const playerApplications = pgTable("player_applications", {
	id: text().primaryKey().notNull(),
	fullName: varchar("full_name", { length: 100 }).notNull(),
	displayName: varchar("display_name", { length: 80 }),
	contactNumber: varchar("contact_number", { length: 30 }).notNull(),
	playingRole: playingRole("playing_role").notNull(),
	photoUrl: varchar("photo_url", { length: 500 }),
	bio: varchar({ length: 2000 }),
	status: applicationStatus().default('PENDING').notNull(),
	submittedAt: timestamp("submitted_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	reviewedAt: timestamp("reviewed_at", { precision: 3, withTimezone: true, mode: 'date' }),
	reviewedBy: varchar("reviewed_by", { length: 120 }),
	reviewNotes: varchar("review_notes", { length: 500 }),
	playerId: text("player_id"),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, withTimezone: true, mode: 'date' }).notNull(),
}, (table) => [
	index("player_applications_contact_number_idx").using("btree", table.contactNumber.asc().nullsLast().op("text_ops")),
	index("player_applications_player_id_idx").using("btree", table.playerId.asc().nullsLast().op("text_ops")),
	index("player_applications_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	foreignKey({
			columns: [table.playerId],
			foreignColumns: [players.id],
			name: "player_applications_player_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);

export const teamApplications = pgTable("team_applications", {
	id: text().primaryKey().notNull(),
	tournamentId: text("tournament_id").notNull(),
	teamName: varchar("team_name", { length: 60 }).notNull(),
	shortName: varchar("short_name", { length: 6 }),
	captainName: varchar("captain_name", { length: 100 }).notNull(),
	captainDisplayName: varchar("captain_display_name", { length: 80 }),
	contactNumber: varchar("contact_number", { length: 30 }).notNull(),
	captainRole: playingRole("captain_role").default('ALL_ROUNDER').notNull(),
	captainBattingStyle: battingStyle("captain_batting_style").default('RIGHT_HAND').notNull(),
	captainBowlingStyle: bowlingStyle("captain_bowling_style").default('NONE').notNull(),
	captainPhotoUrl: varchar("captain_photo_url", { length: 500 }),
	playerCount: integer("player_count").notNull(),
	playersJson: jsonb("players_json"),
	status: applicationStatus().default('PENDING').notNull(),
	submittedAt: timestamp("submitted_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	reviewedAt: timestamp("reviewed_at", { precision: 3, withTimezone: true, mode: 'date' }),
	reviewedBy: varchar("reviewed_by", { length: 120 }),
	reviewNotes: varchar("review_notes", { length: 500 }),
	editToken: text("edit_token"),
	teamId: text("team_id"),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, withTimezone: true, mode: 'date' }).notNull(),
}, (table) => [
	index("team_applications_tournament_id_idx").using("btree", table.tournamentId.asc().nullsLast().op("text_ops")),
	index("team_applications_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	index("team_applications_team_id_idx").using("btree", table.teamId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tournamentId],
			foreignColumns: [tournaments.id],
			name: "team_applications_tournament_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.teamId],
			foreignColumns: [teams.id],
			name: "team_applications_team_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);

export const tournamentGroups = pgTable("tournament_groups", {
	id: text().primaryKey().notNull(),
	tournamentId: text("tournament_id").notNull(),
	name: varchar({ length: 60 }).notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, withTimezone: true, mode: 'date' }).notNull(),
}, (table) => [
	index("tournament_groups_tournament_id_idx").using("btree", table.tournamentId.asc().nullsLast().op("text_ops")),
	uniqueIndex("tournament_groups_tournament_id_name_key").using("btree", table.tournamentId.asc().nullsLast().op("text_ops"), table.name.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tournamentId],
			foreignColumns: [tournaments.id],
			name: "tournament_groups_tournament_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const groupTeams = pgTable("group_teams", {
	id: text().primaryKey().notNull(),
	groupId: text("group_id").notNull(),
	teamId: text("team_id").notNull(),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("group_teams_group_id_idx").using("btree", table.groupId.asc().nullsLast().op("text_ops")),
	uniqueIndex("group_teams_group_id_team_id_key").using("btree", table.groupId.asc().nullsLast().op("text_ops"), table.teamId.asc().nullsLast().op("text_ops")),
	uniqueIndex("group_teams_team_id_key").using("btree", table.teamId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.groupId],
			foreignColumns: [tournamentGroups.id],
			name: "group_teams_group_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.teamId],
			foreignColumns: [teams.id],
			name: "group_teams_team_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const matches = pgTable("matches", {
	id: text().primaryKey().notNull(),
	tournamentId: text("tournament_id").notNull(),
	stage: matchStage().default('LEAGUE').notNull(),
	round: integer(),
	teamAId: text("team_a_id").notNull(),
	teamBId: text("team_b_id").notNull(),
	scheduledAt: timestamp("scheduled_at", { precision: 3, withTimezone: true, mode: 'date' }).notNull(),
	venue: varchar({ length: 160 }),
	status: matchStatus().default('SCHEDULED').notNull(),
	oversPerInnings: integer("overs_per_innings").notNull(),
	playersPerSide: integer("players_per_side").notNull(),
	tossWonByTeamId: text("toss_won_by_team_id"),
	tossDecision: tossDecision("toss_decision"),
	resultType: resultType("result_type"),
	winnerTeamId: text("winner_team_id"),
	marginType: marginType("margin_type"),
	marginValue: integer("margin_value"),
	resultNote: varchar("result_note", { length: 500 }),
	resultOverrideReason: varchar("result_override_reason", { length: 500 }),
	resultOverriddenById: text("result_overridden_by_id"),
	playerOfMatchId: text("player_of_match_id"),
	dataCompleteness: dataCompleteness("data_completeness").default('FULL').notNull(),
	scorecardVersion: integer("scorecard_version").default(0).notNull(),
	draftData: jsonb("draft_data"),
	draftSavedAt: timestamp("draft_saved_at", { precision: 3, withTimezone: true, mode: 'date' }),
	finalizeIdempotencyKey: varchar("finalize_idempotency_key", { length: 120 }),
	finalizedAt: timestamp("finalized_at", { precision: 3, withTimezone: true, mode: 'date' }),
	finalizedById: text("finalized_by_id"),
	correctedAt: timestamp("corrected_at", { precision: 3, withTimezone: true, mode: 'date' }),
	correctedById: text("corrected_by_id"),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, withTimezone: true, mode: 'date' }).notNull(),
	groupId: text("group_id"),
	bracketSlot: integer("bracket_slot"),
}, (table) => [
	uniqueIndex("matches_finalize_idempotency_key_key").using("btree", table.finalizeIdempotencyKey.asc().nullsLast().op("text_ops")),
	index("matches_finalized_at_idx").using("btree", table.finalizedAt.asc().nullsLast().op("timestamptz_ops")),
	index("matches_group_id_idx").using("btree", table.groupId.asc().nullsLast().op("text_ops")),
	index("matches_player_of_match_id_idx").using("btree", table.playerOfMatchId.asc().nullsLast().op("text_ops")),
	index("matches_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	index("matches_team_a_id_idx").using("btree", table.teamAId.asc().nullsLast().op("text_ops")),
	index("matches_team_b_id_idx").using("btree", table.teamBId.asc().nullsLast().op("text_ops")),
	index("matches_tournament_id_scheduled_at_idx").using("btree", table.tournamentId.asc().nullsLast().op("timestamptz_ops"), table.scheduledAt.asc().nullsLast().op("timestamptz_ops")),
	index("matches_tournament_id_stage_idx").using("btree", table.tournamentId.asc().nullsLast().op("enum_ops"), table.stage.asc().nullsLast().op("enum_ops")),
	index("matches_tournament_status_idx").using("btree", table.tournamentId.asc().nullsLast().op("enum_ops"), table.status.asc().nullsLast().op("text_ops")),
	index("matches_winner_team_id_idx").using("btree", table.winnerTeamId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tournamentId],
			foreignColumns: [tournaments.id],
			name: "matches_tournament_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.teamAId],
			foreignColumns: [teams.id],
			name: "matches_team_a_id_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.teamBId],
			foreignColumns: [teams.id],
			name: "matches_team_b_id_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.tossWonByTeamId],
			foreignColumns: [teams.id],
			name: "matches_toss_won_by_team_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	foreignKey({
			columns: [table.winnerTeamId],
			foreignColumns: [teams.id],
			name: "matches_winner_team_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	foreignKey({
			columns: [table.playerOfMatchId],
			foreignColumns: [players.id],
			name: "matches_player_of_match_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	foreignKey({
			columns: [table.finalizedById],
			foreignColumns: [users.id],
			name: "matches_finalized_by_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	foreignKey({
			columns: [table.correctedById],
			foreignColumns: [users.id],
			name: "matches_corrected_by_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	foreignKey({
			columns: [table.resultOverriddenById],
			foreignColumns: [users.id],
			name: "matches_result_overridden_by_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	foreignKey({
			columns: [table.groupId],
			foreignColumns: [tournamentGroups.id],
			name: "matches_group_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	check("matches_teams_differ", sql`team_a_id <> team_b_id`),
	check("matches_overs_range", sql`(overs_per_innings >= 1) AND (overs_per_innings <= 90)`),
	check("matches_players_range", sql`(players_per_side >= 2) AND (players_per_side <= 15)`),
	check("matches_margin_nonnegative", sql`(margin_value IS NULL) OR (margin_value >= 0)`),
	check("matches_margin_pair", sql`(margin_type IS NULL) = (margin_value IS NULL)`),
	check("matches_winner_in_match", sql`(winner_team_id IS NULL) OR ((winner_team_id = team_a_id) OR (winner_team_id = team_b_id))`),
	check("matches_result_consistency", sql`(result_type IS NULL) OR ((result_type = ANY (ARRAY['WIN'::"ResultType", 'FORFEIT'::"ResultType", 'SUPER_OVER'::"ResultType"])) AND (winner_team_id IS NOT NULL)) OR ((result_type = ANY (ARRAY['TIE'::"ResultType", 'NO_RESULT'::"ResultType", 'ABANDONED'::"ResultType"])) AND (winner_team_id IS NULL))`),
	check("matches_completed_has_result", sql`(status <> 'COMPLETED'::"MatchStatus") OR (result_type IS NOT NULL)`),
	check("matches_override_reason_required", sql`(result_override_reason IS NULL) OR (char_length((result_override_reason)::text) >= 5)`),
]);

export const innings = pgTable("innings", {
	id: text().primaryKey().notNull(),
	matchId: text("match_id").notNull(),
	inningsNumber: integer("innings_number").notNull(),
	battingTeamId: text("batting_team_id").notNull(),
	bowlingTeamId: text("bowling_team_id").notNull(),
	mode: inningsMode().default('FULL').notNull(),
	runs: integer().default(0).notNull(),
	wickets: integer().default(0).notNull(),
	legalBalls: integer("legal_balls").default(0).notNull(),
	byes: integer().default(0).notNull(),
	legByes: integer("leg_byes").default(0).notNull(),
	penaltyRuns: integer("penalty_runs").default(0).notNull(),
	wides: integer().default(0).notNull(),
	noBalls: integer("no_balls").default(0).notNull(),
	isDeclared: boolean("is_declared").default(false).notNull(),
	targetRuns: integer("target_runs"),
	ballsUnknown: boolean("balls_unknown").default(false).notNull(),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, withTimezone: true, mode: 'date' }).notNull(),
}, (table) => [
	index("innings_batting_team_id_idx").using("btree", table.battingTeamId.asc().nullsLast().op("text_ops")),
	index("innings_bowling_team_id_idx").using("btree", table.bowlingTeamId.asc().nullsLast().op("text_ops")),
	uniqueIndex("innings_match_id_innings_number_key").using("btree", table.matchId.asc().nullsLast().op("int4_ops"), table.inningsNumber.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.matchId],
			foreignColumns: [matches.id],
			name: "innings_match_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.battingTeamId],
			foreignColumns: [teams.id],
			name: "innings_batting_team_id_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.bowlingTeamId],
			foreignColumns: [teams.id],
			name: "innings_bowling_team_id_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	check("innings_number_range", sql`innings_number = ANY (ARRAY[1, 2])`),
	check("innings_teams_differ", sql`batting_team_id <> bowling_team_id`),
	check("innings_runs_nonnegative", sql`(runs >= 0) AND (byes >= 0) AND (leg_byes >= 0) AND (penalty_runs >= 0) AND (wides >= 0) AND (no_balls >= 0)`),
	check("innings_balls_nonnegative", sql`legal_balls >= 0`),
	check("innings_wickets_range", sql`(wickets >= 0) AND (wickets <= 30)`),
	check("innings_target_positive", sql`(target_runs IS NULL) OR (target_runs > 0)`),
]);

export const battingEntries = pgTable("batting_entries", {
	id: text().primaryKey().notNull(),
	matchId: text("match_id").notNull(),
	inningsId: text("innings_id").notNull(),
	teamId: text("team_id").notNull(),
	playerId: text("player_id").notNull(),
	battingPosition: integer("batting_position").notNull(),
	runs: integer().default(0).notNull(),
	balls: integer().default(0).notNull(),
	fours: integer().default(0).notNull(),
	sixes: integer().default(0).notNull(),
	dismissalType: dismissalType("dismissal_type").notNull(),
	bowlerId: text("bowler_id"),
	fielderId: text("fielder_id"),
	secondFielderId: text("second_fielder_id"),
	dismissedAtWicket: integer("dismissed_at_wicket"),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("batting_entries_bowler_id_idx").using("btree", table.bowlerId.asc().nullsLast().op("text_ops")),
	index("batting_entries_fielder_id_idx").using("btree", table.fielderId.asc().nullsLast().op("text_ops")),
	uniqueIndex("batting_entries_innings_id_player_id_key").using("btree", table.inningsId.asc().nullsLast().op("text_ops"), table.playerId.asc().nullsLast().op("text_ops")),
	index("batting_entries_match_id_idx").using("btree", table.matchId.asc().nullsLast().op("text_ops")),
	index("batting_entries_player_id_idx").using("btree", table.playerId.asc().nullsLast().op("text_ops")),
	index("batting_entries_player_match_idx").using("btree", table.playerId.asc().nullsLast().op("text_ops"), table.matchId.asc().nullsLast().op("text_ops")),
	index("batting_entries_team_id_idx").using("btree", table.teamId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.matchId],
			foreignColumns: [matches.id],
			name: "batting_entries_match_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.inningsId],
			foreignColumns: [innings.id],
			name: "batting_entries_innings_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.teamId],
			foreignColumns: [teams.id],
			name: "batting_entries_team_id_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.playerId],
			foreignColumns: [players.id],
			name: "batting_entries_player_id_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.bowlerId],
			foreignColumns: [players.id],
			name: "batting_entries_bowler_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	foreignKey({
			columns: [table.fielderId],
			foreignColumns: [players.id],
			name: "batting_entries_fielder_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	foreignKey({
			columns: [table.secondFielderId],
			foreignColumns: [players.id],
			name: "batting_entries_second_fielder_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	check("batting_runs_nonnegative", sql`(runs >= 0) AND (balls >= 0) AND (fours >= 0) AND (sixes >= 0)`),
	check("batting_position_positive", sql`batting_position >= 1`),
	check("batting_fielder_pair", sql`(second_fielder_id IS NULL) OR ((fielder_id IS NOT NULL) AND (fielder_id <> second_fielder_id))`),
	check("batting_assist_requires_runout", sql`(second_fielder_id IS NULL) OR (dismissal_type = 'RUN_OUT'::"DismissalType")`),
]);

export const bowlingEntries = pgTable("bowling_entries", {
	id: text().primaryKey().notNull(),
	matchId: text("match_id").notNull(),
	inningsId: text("innings_id").notNull(),
	teamId: text("team_id").notNull(),
	playerId: text("player_id").notNull(),
	legalBalls: integer("legal_balls").default(0).notNull(),
	maidens: integer().default(0).notNull(),
	runsConceded: integer("runs_conceded").default(0).notNull(),
	wickets: integer().default(0).notNull(),
	wides: integer().default(0).notNull(),
	noBalls: integer("no_balls").default(0).notNull(),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	uniqueIndex("bowling_entries_innings_id_player_id_key").using("btree", table.inningsId.asc().nullsLast().op("text_ops"), table.playerId.asc().nullsLast().op("text_ops")),
	index("bowling_entries_match_id_idx").using("btree", table.matchId.asc().nullsLast().op("text_ops")),
	index("bowling_entries_player_id_idx").using("btree", table.playerId.asc().nullsLast().op("text_ops")),
	index("bowling_entries_team_id_idx").using("btree", table.teamId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.matchId],
			foreignColumns: [matches.id],
			name: "bowling_entries_match_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.inningsId],
			foreignColumns: [innings.id],
			name: "bowling_entries_innings_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.teamId],
			foreignColumns: [teams.id],
			name: "bowling_entries_team_id_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.playerId],
			foreignColumns: [players.id],
			name: "bowling_entries_player_id_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	check("bowling_nonnegative", sql`(legal_balls >= 0) AND (maidens >= 0) AND (runs_conceded >= 0) AND (wides >= 0) AND (no_balls >= 0)`),
	check("bowling_wickets_range", sql`(wickets >= 0) AND (wickets <= 10)`),
]);

export const awards = pgTable("awards", {
	id: text().primaryKey().notNull(),
	type: awardType().notNull(),
	tournamentId: text("tournament_id"),
	matchId: text("match_id"),
	playerId: text("player_id").notNull(),
	note: varchar({ length: 500 }),
	awardedAt: timestamp("awarded_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	createdById: text("created_by_id"),
}, (table) => [
	index("awards_match_id_idx").using("btree", table.matchId.asc().nullsLast().op("text_ops")),
	index("awards_player_id_idx").using("btree", table.playerId.asc().nullsLast().op("text_ops")),
	index("awards_tournament_id_idx").using("btree", table.tournamentId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tournamentId],
			foreignColumns: [tournaments.id],
			name: "awards_tournament_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.matchId],
			foreignColumns: [matches.id],
			name: "awards_match_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.playerId],
			foreignColumns: [players.id],
			name: "awards_player_id_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.createdById],
			foreignColumns: [users.id],
			name: "awards_created_by_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	check("awards_single_scope", sql`num_nonnulls(tournament_id, match_id) = 1`),
]);

export const playerStatCache = pgTable("player_stat_cache", {
	playerId: text("player_id").primaryKey().notNull(),
	matchesPlayed: integer("matches_played").default(0).notNull(),
	wins: integer().default(0).notNull(),
	playerOfMatchCount: integer("player_of_match_count").default(0).notNull(),
	battingInnings: integer("batting_innings").default(0).notNull(),
	runs: integer().default(0).notNull(),
	ballsFaced: integer("balls_faced").default(0).notNull(),
	notOuts: integer("not_outs").default(0).notNull(),
	fours: integer().default(0).notNull(),
	sixes: integer().default(0).notNull(),
	highScore: integer("high_score").default(0).notNull(),
	highScoreNotOut: boolean("high_score_not_out").default(false).notNull(),
	fifties: integer().default(0).notNull(),
	hundreds: integer().default(0).notNull(),
	bowlingInnings: integer("bowling_innings").default(0).notNull(),
	bowlingBalls: integer("bowling_balls").default(0).notNull(),
	maidens: integer().default(0).notNull(),
	runsConceded: integer("runs_conceded").default(0).notNull(),
	wickets: integer().default(0).notNull(),
	bestWickets: integer("best_wickets").default(0).notNull(),
	bestRunsConceded: integer("best_runs_conceded").default(0).notNull(),
	catches: integer().default(0).notNull(),
	stumpings: integer().default(0).notNull(),
	runOutsDirect: integer("run_outs_direct").default(0).notNull(),
	runOutsAssisted: integer("run_outs_assisted").default(0).notNull(),
	sourceFingerprint: varchar("source_fingerprint", { length: 64 }),
	computedAt: timestamp("computed_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("player_stat_cache_catches_idx").using("btree", table.catches.asc().nullsLast().op("int4_ops")),
	index("player_stat_cache_runs_idx").using("btree", table.runs.asc().nullsLast().op("int4_ops")),
	index("player_stat_cache_wickets_idx").using("btree", table.wickets.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.playerId],
			foreignColumns: [players.id],
			name: "player_stat_cache_player_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	check("stat_cache_nonnegative", sql`(matches_played >= 0) AND (wins >= 0) AND (player_of_match_count >= 0) AND (batting_innings >= 0) AND (runs >= 0) AND (balls_faced >= 0) AND (not_outs >= 0) AND (fours >= 0) AND (sixes >= 0) AND (high_score >= 0) AND (fifties >= 0) AND (hundreds >= 0) AND (bowling_innings >= 0) AND (bowling_balls >= 0) AND (maidens >= 0) AND (runs_conceded >= 0) AND (wickets >= 0) AND (best_wickets >= 0) AND (best_runs_conceded >= 0) AND (catches >= 0) AND (stumpings >= 0) AND (run_outs_direct >= 0) AND (run_outs_assisted >= 0)`),
	check("stat_cache_wins_le_matches", sql`wins <= matches_played`),
]);

export const teamAccounts = pgTable("team_accounts", {
	id: text().primaryKey().notNull(),
	teamId: text("team_id").notNull(),
	username: varchar({ length: 80 }).notNull(),
	passwordHash: text("password_hash").notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	lastLoginAt: timestamp("last_login_at", { precision: 3, withTimezone: true, mode: 'date' }),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	uniqueIndex("team_accounts_team_id_key").using("btree", table.teamId.asc().nullsLast().op("text_ops")),
	uniqueIndex("team_accounts_username_lower_key").using("btree", sql`lower((username)::text)`),
	foreignKey({
			columns: [table.teamId],
			foreignColumns: [teams.id],
			name: "team_accounts_team_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const customFixtureConfigs = pgTable("custom_fixture_configs", {
	id: text().primaryKey().notNull(),
	tournamentId: text("tournament_id").notNull(),
	fixtureMode: varchar("fixture_mode", { length: 30 }).default('KNOCKOUT').notNull(),
	round2Unlocked: boolean("round2_unlocked").default(false).notNull(),
	round3Confirmed: boolean("round3_confirmed").default(false).notNull(),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	uniqueIndex("custom_fixture_configs_tournament_id_key").using("btree", table.tournamentId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tournamentId],
			foreignColumns: [tournaments.id],
			name: "custom_fixture_configs_tournament_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const customFixtureGroups = pgTable("custom_fixture_groups", {
	id: text().primaryKey().notNull(),
	tournamentId: text("tournament_id").notNull(),
	roundNumber: integer("round_number").notNull(),
	groupCode: varchar("group_code", { length: 4 }).notNull(),
	slot1TeamId: text("slot1_team_id").notNull(),
	slot2TeamId: text("slot2_team_id").notNull(),
	slot3TeamId: text("slot3_team_id").notNull(),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	uniqueIndex("custom_fixture_groups_tournament_round_group_key").using("btree", table.tournamentId.asc().nullsLast().op("text_ops"), table.roundNumber.asc().nullsLast().op("int4_ops"), table.groupCode.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tournamentId],
			foreignColumns: [tournaments.id],
			name: "custom_fixture_groups_tournament_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const customFixtureMatches = pgTable("custom_fixture_matches", {
	id: text().primaryKey().notNull(),
	tournamentId: text("tournament_id").notNull(),
	matchId: text("match_id").notNull(),
	roundNumber: integer("round_number").notNull(),
	groupCode: varchar("group_code", { length: 4 }),
	matchCode: varchar("match_code", { length: 30 }).notNull(),
	title: varchar({ length: 80 }).notNull(),
	createdAt: timestamp("created_at", { precision: 3, withTimezone: true, mode: 'date' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	uniqueIndex("custom_fixture_matches_match_id_key").using("btree", table.matchId.asc().nullsLast().op("text_ops")),
	uniqueIndex("custom_fixture_matches_tournament_code_key").using("btree", table.tournamentId.asc().nullsLast().op("text_ops"), table.matchCode.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tournamentId],
			foreignColumns: [tournaments.id],
			name: "custom_fixture_matches_tournament_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.matchId],
			foreignColumns: [matches.id],
			name: "custom_fixture_matches_match_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);
