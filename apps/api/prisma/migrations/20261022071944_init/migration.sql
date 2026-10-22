-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'SUPER_ADMIN');

-- CreateEnum
CREATE TYPE "PlayingRole" AS ENUM ('BATTER', 'BOWLER', 'ALL_ROUNDER', 'WICKET_KEEPER');

-- CreateEnum
CREATE TYPE "BattingStyle" AS ENUM ('RIGHT_HAND', 'LEFT_HAND');

-- CreateEnum
CREATE TYPE "BowlingStyle" AS ENUM ('NONE', 'RIGHT_ARM_MEDIUM', 'RIGHT_ARM_FAST', 'RIGHT_ARM_OFF_BREAK', 'RIGHT_ARM_LEG_BREAK', 'LEFT_ARM_MEDIUM', 'LEFT_ARM_FAST', 'LEFT_ARM_ORTHODOX');

-- CreateEnum
CREATE TYPE "TournamentStatus" AS ENUM ('DRAFT', 'REGISTRATION_OPEN', 'TEAMS_PENDING', 'TEAMS_CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'POSTPONED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RegistrationStatus" AS ENUM ('REGISTERED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "MatchStage" AS ENUM ('LEAGUE', 'QUARTER', 'SEMI', 'FINAL', 'OTHER');

-- CreateEnum
CREATE TYPE "MatchStatus" AS ENUM ('SCHEDULED', 'LIVE', 'COMPLETED', 'ABANDONED', 'CANCELLED', 'NO_RESULT');

-- CreateEnum
CREATE TYPE "ResultType" AS ENUM ('WIN', 'TIE', 'NO_RESULT', 'ABANDONED', 'FORFEIT', 'SUPER_OVER');

-- CreateEnum
CREATE TYPE "MarginType" AS ENUM ('RUNS', 'WICKETS');

-- CreateEnum
CREATE TYPE "TossDecision" AS ENUM ('BAT', 'BOWL');

-- CreateEnum
CREATE TYPE "DataCompleteness" AS ENUM ('FULL', 'TOTALS_ONLY', 'PARTIAL');

-- CreateEnum
CREATE TYPE "InningsMode" AS ENUM ('FULL', 'TOTALS_ONLY');

-- CreateEnum
CREATE TYPE "DismissalType" AS ENUM ('NOT_OUT', 'BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET', 'RETIRED_HURT', 'RETIRED_OUT', 'OBSTRUCTING', 'TIMED_OUT', 'DID_NOT_BAT');

-- CreateEnum
CREATE TYPE "AwardType" AS ENUM ('PLAYER_OF_MATCH', 'PLAYER_OF_TOURNAMENT', 'BEST_BATTER', 'BEST_BOWLER', 'BEST_FIELDER', 'CUSTOM');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" VARCHAR(200) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'ADMIN',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "must_change_password" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMPTZ(3),
    "password_changed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "failed_login_count" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "key" VARCHAR(80) NOT NULL,
    "value" JSONB NOT NULL,
    "updated_by_id" TEXT,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "players" (
    "id" TEXT NOT NULL,
    "first_name" VARCHAR(60) NOT NULL,
    "last_name" VARCHAR(60) NOT NULL,
    "display_name" VARCHAR(80),
    "playing_role" "PlayingRole" NOT NULL,
    "batting_style" "BattingStyle" NOT NULL,
    "bowling_style" "BowlingStyle" NOT NULL DEFAULT 'NONE',
    "date_of_birth" DATE,
    "bio" VARCHAR(2000),
    "photo_url" VARCHAR(500),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "merged_into_id" TEXT,
    "merged_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tournaments" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "slug" VARCHAR(140) NOT NULL,
    "status" "TournamentStatus" NOT NULL DEFAULT 'DRAFT',
    "start_date" TIMESTAMPTZ(3) NOT NULL,
    "end_date" TIMESTAMPTZ(3),
    "venue" VARCHAR(160) NOT NULL,
    "overs_per_innings" INTEGER NOT NULL DEFAULT 20,
    "players_per_side" INTEGER NOT NULL DEFAULT 11,
    "max_squad_size" INTEGER NOT NULL DEFAULT 15,
    "points_for_win" INTEGER NOT NULL DEFAULT 2,
    "points_for_tie" INTEGER NOT NULL DEFAULT 1,
    "points_for_no_result" INTEGER NOT NULL DEFAULT 0,
    "notes" VARCHAR(4000),
    "status_reason" VARCHAR(500),
    "created_by_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tournaments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "player_registrations" (
    "id" TEXT NOT NULL,
    "tournament_id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "status" "RegistrationStatus" NOT NULL DEFAULT 'REGISTERED',
    "skill_rating" INTEGER,
    "registered_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawn_at" TIMESTAMPTZ(3),
    "reason" VARCHAR(500),

    CONSTRAINT "player_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teams" (
    "id" TEXT NOT NULL,
    "tournament_id" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "short_name" VARCHAR(6),
    "color_hex" VARCHAR(7) NOT NULL DEFAULT '#22c55e',
    "captain_player_id" TEXT,
    "vice_captain_player_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_memberships" (
    "id" TEXT NOT NULL,
    "team_id" TEXT NOT NULL,
    "tournament_id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "joined_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "left_at" TIMESTAMPTZ(3),
    "reason" VARCHAR(500),

    CONSTRAINT "team_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "matches" (
    "id" TEXT NOT NULL,
    "tournament_id" TEXT NOT NULL,
    "stage" "MatchStage" NOT NULL DEFAULT 'LEAGUE',
    "round" INTEGER,
    "team_a_id" TEXT NOT NULL,
    "team_b_id" TEXT NOT NULL,
    "scheduled_at" TIMESTAMPTZ(3) NOT NULL,
    "venue" VARCHAR(160),
    "status" "MatchStatus" NOT NULL DEFAULT 'SCHEDULED',
    "overs_per_innings" INTEGER NOT NULL,
    "players_per_side" INTEGER NOT NULL,
    "toss_won_by_team_id" TEXT,
    "toss_decision" "TossDecision",
    "result_type" "ResultType",
    "winner_team_id" TEXT,
    "margin_type" "MarginType",
    "margin_value" INTEGER,
    "result_note" VARCHAR(500),
    "result_override_reason" VARCHAR(500),
    "result_overridden_by_id" TEXT,
    "player_of_match_id" TEXT,
    "data_completeness" "DataCompleteness" NOT NULL DEFAULT 'FULL',
    "scorecard_version" INTEGER NOT NULL DEFAULT 0,
    "draft_data" JSONB,
    "draft_saved_at" TIMESTAMPTZ(3),
    "finalize_idempotency_key" VARCHAR(120),
    "finalized_at" TIMESTAMPTZ(3),
    "finalized_by_id" TEXT,
    "corrected_at" TIMESTAMPTZ(3),
    "corrected_by_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_players" (
    "id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "team_id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "batting_order" INTEGER,
    "is_captain" BOOLEAN NOT NULL DEFAULT false,
    "is_wicketkeeper" BOOLEAN NOT NULL DEFAULT false,
    "did_not_bat" BOOLEAN NOT NULL DEFAULT false,
    "is_substitute" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "match_players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "innings" (
    "id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "innings_number" INTEGER NOT NULL,
    "batting_team_id" TEXT NOT NULL,
    "bowling_team_id" TEXT NOT NULL,
    "mode" "InningsMode" NOT NULL DEFAULT 'FULL',
    "runs" INTEGER NOT NULL DEFAULT 0,
    "wickets" INTEGER NOT NULL DEFAULT 0,
    "legal_balls" INTEGER NOT NULL DEFAULT 0,
    "byes" INTEGER NOT NULL DEFAULT 0,
    "leg_byes" INTEGER NOT NULL DEFAULT 0,
    "penalty_runs" INTEGER NOT NULL DEFAULT 0,
    "wides" INTEGER NOT NULL DEFAULT 0,
    "no_balls" INTEGER NOT NULL DEFAULT 0,
    "is_declared" BOOLEAN NOT NULL DEFAULT false,
    "target_runs" INTEGER,
    "balls_unknown" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "innings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batting_entries" (
    "id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "innings_id" TEXT NOT NULL,
    "team_id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "batting_position" INTEGER NOT NULL,
    "runs" INTEGER NOT NULL DEFAULT 0,
    "balls" INTEGER NOT NULL DEFAULT 0,
    "fours" INTEGER NOT NULL DEFAULT 0,
    "sixes" INTEGER NOT NULL DEFAULT 0,
    "dismissal_type" "DismissalType" NOT NULL,
    "bowler_id" TEXT,
    "fielder_id" TEXT,
    "second_fielder_id" TEXT,
    "dismissed_at_wicket" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batting_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bowling_entries" (
    "id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "innings_id" TEXT NOT NULL,
    "team_id" TEXT NOT NULL,
    "player_id" TEXT NOT NULL,
    "legal_balls" INTEGER NOT NULL DEFAULT 0,
    "maidens" INTEGER NOT NULL DEFAULT 0,
    "runs_conceded" INTEGER NOT NULL DEFAULT 0,
    "wickets" INTEGER NOT NULL DEFAULT 0,
    "wides" INTEGER NOT NULL DEFAULT 0,
    "no_balls" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bowling_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_revisions" (
    "id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "reason" VARCHAR(1000) NOT NULL,
    "snapshot" JSONB NOT NULL,
    "created_by_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "awards" (
    "id" TEXT NOT NULL,
    "type" "AwardType" NOT NULL,
    "tournament_id" TEXT,
    "match_id" TEXT,
    "player_id" TEXT NOT NULL,
    "note" VARCHAR(500),
    "awarded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by_id" TEXT,

    CONSTRAINT "awards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "actor_id" TEXT,
    "actor_email" VARCHAR(200),
    "action" VARCHAR(80) NOT NULL,
    "entity_type" VARCHAR(60) NOT NULL,
    "entity_id" VARCHAR(80) NOT NULL,
    "reason" VARCHAR(1000),
    "before" JSONB,
    "after" JSONB,
    "ip" VARCHAR(64),
    "user_agent" VARCHAR(300),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "player_stat_cache" (
    "player_id" TEXT NOT NULL,
    "matches_played" INTEGER NOT NULL DEFAULT 0,
    "wins" INTEGER NOT NULL DEFAULT 0,
    "player_of_match_count" INTEGER NOT NULL DEFAULT 0,
    "batting_innings" INTEGER NOT NULL DEFAULT 0,
    "runs" INTEGER NOT NULL DEFAULT 0,
    "balls_faced" INTEGER NOT NULL DEFAULT 0,
    "not_outs" INTEGER NOT NULL DEFAULT 0,
    "fours" INTEGER NOT NULL DEFAULT 0,
    "sixes" INTEGER NOT NULL DEFAULT 0,
    "high_score" INTEGER NOT NULL DEFAULT 0,
    "high_score_not_out" BOOLEAN NOT NULL DEFAULT false,
    "fifties" INTEGER NOT NULL DEFAULT 0,
    "hundreds" INTEGER NOT NULL DEFAULT 0,
    "bowling_innings" INTEGER NOT NULL DEFAULT 0,
    "bowling_balls" INTEGER NOT NULL DEFAULT 0,
    "maidens" INTEGER NOT NULL DEFAULT 0,
    "runs_conceded" INTEGER NOT NULL DEFAULT 0,
    "wickets" INTEGER NOT NULL DEFAULT 0,
    "best_wickets" INTEGER NOT NULL DEFAULT 0,
    "best_runs_conceded" INTEGER NOT NULL DEFAULT 0,
    "catches" INTEGER NOT NULL DEFAULT 0,
    "stumpings" INTEGER NOT NULL DEFAULT 0,
    "run_outs_direct" INTEGER NOT NULL DEFAULT 0,
    "run_outs_assisted" INTEGER NOT NULL DEFAULT 0,
    "source_fingerprint" VARCHAR(64),
    "computed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "player_stat_cache_pkey" PRIMARY KEY ("player_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_role_idx" ON "users"("role");

-- CreateIndex
CREATE INDEX "users_is_active_idx" ON "users"("is_active");

-- CreateIndex
CREATE INDEX "players_last_name_first_name_idx" ON "players"("last_name", "first_name");

-- CreateIndex
CREATE INDEX "players_is_active_idx" ON "players"("is_active");

-- CreateIndex
CREATE INDEX "players_merged_into_id_idx" ON "players"("merged_into_id");

-- CreateIndex
CREATE UNIQUE INDEX "tournaments_slug_key" ON "tournaments"("slug");

-- CreateIndex
CREATE INDEX "tournaments_status_idx" ON "tournaments"("status");

-- CreateIndex
CREATE INDEX "tournaments_start_date_idx" ON "tournaments"("start_date");

-- CreateIndex
CREATE INDEX "player_registrations_player_id_idx" ON "player_registrations"("player_id");

-- CreateIndex
CREATE INDEX "player_registrations_tournament_id_status_idx" ON "player_registrations"("tournament_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "player_registrations_tournament_id_player_id_key" ON "player_registrations"("tournament_id", "player_id");

-- CreateIndex
CREATE INDEX "teams_tournament_id_idx" ON "teams"("tournament_id");

-- CreateIndex
CREATE INDEX "teams_captain_player_id_idx" ON "teams"("captain_player_id");

-- CreateIndex
CREATE UNIQUE INDEX "teams_id_tournament_id_key" ON "teams"("id", "tournament_id");

-- CreateIndex
CREATE UNIQUE INDEX "teams_tournament_id_name_key" ON "teams"("tournament_id", "name");

-- CreateIndex
CREATE INDEX "team_memberships_tournament_id_player_id_idx" ON "team_memberships"("tournament_id", "player_id");

-- CreateIndex
CREATE INDEX "team_memberships_player_id_idx" ON "team_memberships"("player_id");

-- CreateIndex
CREATE UNIQUE INDEX "team_memberships_team_id_player_id_key" ON "team_memberships"("team_id", "player_id");

-- CreateIndex
CREATE UNIQUE INDEX "matches_finalize_idempotency_key_key" ON "matches"("finalize_idempotency_key");

-- CreateIndex
CREATE INDEX "matches_tournament_id_scheduled_at_idx" ON "matches"("tournament_id", "scheduled_at");

-- CreateIndex
CREATE INDEX "matches_status_idx" ON "matches"("status");

-- CreateIndex
CREATE INDEX "matches_team_a_id_idx" ON "matches"("team_a_id");

-- CreateIndex
CREATE INDEX "matches_team_b_id_idx" ON "matches"("team_b_id");

-- CreateIndex
CREATE INDEX "matches_winner_team_id_idx" ON "matches"("winner_team_id");

-- CreateIndex
CREATE INDEX "matches_player_of_match_id_idx" ON "matches"("player_of_match_id");

-- CreateIndex
CREATE INDEX "matches_finalized_at_idx" ON "matches"("finalized_at");

-- CreateIndex
CREATE INDEX "match_players_match_id_team_id_idx" ON "match_players"("match_id", "team_id");

-- CreateIndex
CREATE INDEX "match_players_player_id_idx" ON "match_players"("player_id");

-- CreateIndex
CREATE UNIQUE INDEX "match_players_match_id_player_id_key" ON "match_players"("match_id", "player_id");

-- CreateIndex
CREATE INDEX "innings_batting_team_id_idx" ON "innings"("batting_team_id");

-- CreateIndex
CREATE INDEX "innings_bowling_team_id_idx" ON "innings"("bowling_team_id");

-- CreateIndex
CREATE UNIQUE INDEX "innings_match_id_innings_number_key" ON "innings"("match_id", "innings_number");

-- CreateIndex
CREATE INDEX "batting_entries_match_id_idx" ON "batting_entries"("match_id");

-- CreateIndex
CREATE INDEX "batting_entries_player_id_idx" ON "batting_entries"("player_id");

-- CreateIndex
CREATE INDEX "batting_entries_bowler_id_idx" ON "batting_entries"("bowler_id");

-- CreateIndex
CREATE INDEX "batting_entries_fielder_id_idx" ON "batting_entries"("fielder_id");

-- CreateIndex
CREATE INDEX "batting_entries_team_id_idx" ON "batting_entries"("team_id");

-- CreateIndex
CREATE UNIQUE INDEX "batting_entries_innings_id_player_id_key" ON "batting_entries"("innings_id", "player_id");

-- CreateIndex
CREATE INDEX "bowling_entries_match_id_idx" ON "bowling_entries"("match_id");

-- CreateIndex
CREATE INDEX "bowling_entries_player_id_idx" ON "bowling_entries"("player_id");

-- CreateIndex
CREATE INDEX "bowling_entries_team_id_idx" ON "bowling_entries"("team_id");

-- CreateIndex
CREATE UNIQUE INDEX "bowling_entries_innings_id_player_id_key" ON "bowling_entries"("innings_id", "player_id");

-- CreateIndex
CREATE INDEX "match_revisions_match_id_created_at_idx" ON "match_revisions"("match_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "match_revisions_match_id_version_key" ON "match_revisions"("match_id", "version");

-- CreateIndex
CREATE INDEX "awards_tournament_id_idx" ON "awards"("tournament_id");

-- CreateIndex
CREATE INDEX "awards_match_id_idx" ON "awards"("match_id");

-- CreateIndex
CREATE INDEX "awards_player_id_idx" ON "awards"("player_id");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_idx" ON "audit_logs"("actor_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "player_stat_cache_runs_idx" ON "player_stat_cache"("runs");

-- CreateIndex
CREATE INDEX "player_stat_cache_wickets_idx" ON "player_stat_cache"("wickets");

-- CreateIndex
CREATE INDEX "player_stat_cache_catches_idx" ON "player_stat_cache"("catches");

-- AddForeignKey
ALTER TABLE "system_settings" ADD CONSTRAINT "system_settings_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "players" ADD CONSTRAINT "players_merged_into_id_fkey" FOREIGN KEY ("merged_into_id") REFERENCES "players"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tournaments" ADD CONSTRAINT "tournaments_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_registrations" ADD CONSTRAINT "player_registrations_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_registrations" ADD CONSTRAINT "player_registrations_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_captain_player_id_fkey" FOREIGN KEY ("captain_player_id") REFERENCES "players"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_vice_captain_player_id_fkey" FOREIGN KEY ("vice_captain_player_id") REFERENCES "players"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_memberships" ADD CONSTRAINT "team_memberships_team_id_tournament_id_fkey" FOREIGN KEY ("team_id", "tournament_id") REFERENCES "teams"("id", "tournament_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_memberships" ADD CONSTRAINT "team_memberships_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_memberships" ADD CONSTRAINT "team_memberships_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_team_a_id_fkey" FOREIGN KEY ("team_a_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_team_b_id_fkey" FOREIGN KEY ("team_b_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_toss_won_by_team_id_fkey" FOREIGN KEY ("toss_won_by_team_id") REFERENCES "teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_winner_team_id_fkey" FOREIGN KEY ("winner_team_id") REFERENCES "teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_player_of_match_id_fkey" FOREIGN KEY ("player_of_match_id") REFERENCES "players"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_finalized_by_id_fkey" FOREIGN KEY ("finalized_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_corrected_by_id_fkey" FOREIGN KEY ("corrected_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_result_overridden_by_id_fkey" FOREIGN KEY ("result_overridden_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "innings" ADD CONSTRAINT "innings_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "innings" ADD CONSTRAINT "innings_batting_team_id_fkey" FOREIGN KEY ("batting_team_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "innings" ADD CONSTRAINT "innings_bowling_team_id_fkey" FOREIGN KEY ("bowling_team_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batting_entries" ADD CONSTRAINT "batting_entries_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batting_entries" ADD CONSTRAINT "batting_entries_innings_id_fkey" FOREIGN KEY ("innings_id") REFERENCES "innings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batting_entries" ADD CONSTRAINT "batting_entries_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batting_entries" ADD CONSTRAINT "batting_entries_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batting_entries" ADD CONSTRAINT "batting_entries_bowler_id_fkey" FOREIGN KEY ("bowler_id") REFERENCES "players"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batting_entries" ADD CONSTRAINT "batting_entries_fielder_id_fkey" FOREIGN KEY ("fielder_id") REFERENCES "players"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batting_entries" ADD CONSTRAINT "batting_entries_second_fielder_id_fkey" FOREIGN KEY ("second_fielder_id") REFERENCES "players"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bowling_entries" ADD CONSTRAINT "bowling_entries_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bowling_entries" ADD CONSTRAINT "bowling_entries_innings_id_fkey" FOREIGN KEY ("innings_id") REFERENCES "innings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bowling_entries" ADD CONSTRAINT "bowling_entries_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bowling_entries" ADD CONSTRAINT "bowling_entries_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_revisions" ADD CONSTRAINT "match_revisions_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_revisions" ADD CONSTRAINT "match_revisions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "awards" ADD CONSTRAINT "awards_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "awards" ADD CONSTRAINT "awards_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "awards" ADD CONSTRAINT "awards_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "awards" ADD CONSTRAINT "awards_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_stat_cache" ADD CONSTRAINT "player_stat_cache_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;
