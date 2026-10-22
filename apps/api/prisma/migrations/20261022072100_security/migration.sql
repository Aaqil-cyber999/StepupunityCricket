-- ---------------------------------------------------------------------------
-- Security hardening migration
--
-- 1. Row Level Security on every public table (default deny).
-- 2. Revoke all privileges from the Supabase client roles (`anon`,
--    `authenticated`). The API is the only data path and connects as the table
--    owner; the browser never talks to PostgREST.
-- 3. Database CHECK constraints for invariants the API also validates.
-- 4. Partial unique indexes (one active squad per player per tournament,
--    case-insensitive e-mail).
-- 5. Immutable audit log + match revision trail.
-- 6. updated_at safety-net trigger for raw SQL maintenance.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1 + 2. RLS + privilege revocation
-- ---------------------------------------------------------------------------
DO $security$
DECLARE
  t record;
  r text;
BEGIN
  FOR t IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
    -- No policies are created: every role except the table owner is denied.
  END LOOP;

  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON SCHEMA public FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM %I', r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I', r);
    END IF;
  END LOOP;
END
$security$;

-- ---------------------------------------------------------------------------
-- 3. Domain invariants (defence in depth; Zod validates first)
-- ---------------------------------------------------------------------------

ALTER TABLE tournaments
  ADD CONSTRAINT tournaments_overs_range CHECK (overs_per_innings BETWEEN 1 AND 90),
  ADD CONSTRAINT tournaments_players_range CHECK (players_per_side BETWEEN 2 AND 15),
  ADD CONSTRAINT tournaments_squad_range CHECK (max_squad_size BETWEEN 2 AND 30),
  ADD CONSTRAINT tournaments_dates CHECK (end_date IS NULL OR end_date >= start_date),
  ADD CONSTRAINT tournaments_points_nonnegative
    CHECK (points_for_win >= 0 AND points_for_tie >= 0 AND points_for_no_result >= 0);

ALTER TABLE teams
  ADD CONSTRAINT teams_colour_hex CHECK (color_hex ~ '^#[0-9a-fA-F]{6}$');

ALTER TABLE players
  ADD CONSTRAINT players_dob_past CHECK (date_of_birth IS NULL OR date_of_birth <= CURRENT_DATE),
  ADD CONSTRAINT players_not_merged_into_self CHECK (merged_into_id IS NULL OR merged_into_id <> id);

ALTER TABLE player_registrations
  ADD CONSTRAINT registrations_rating_range CHECK (skill_rating IS NULL OR skill_rating BETWEEN 1 AND 5);

ALTER TABLE team_memberships
  ADD CONSTRAINT memberships_window CHECK (left_at IS NULL OR left_at >= joined_at);

ALTER TABLE match_players
  ADD CONSTRAINT match_players_order_positive CHECK (batting_order IS NULL OR batting_order >= 1);

ALTER TABLE matches
  ADD CONSTRAINT matches_teams_differ CHECK (team_a_id <> team_b_id),
  ADD CONSTRAINT matches_overs_range CHECK (overs_per_innings BETWEEN 1 AND 90),
  ADD CONSTRAINT matches_players_range CHECK (players_per_side BETWEEN 2 AND 15),
  ADD CONSTRAINT matches_margin_nonnegative CHECK (margin_value IS NULL OR margin_value >= 0),
  ADD CONSTRAINT matches_margin_pair CHECK ((margin_type IS NULL) = (margin_value IS NULL)),
  ADD CONSTRAINT matches_winner_in_match
    CHECK (winner_team_id IS NULL OR winner_team_id IN (team_a_id, team_b_id)),
  ADD CONSTRAINT matches_result_consistency CHECK (
    (result_type IS NULL)
    OR (result_type IN ('WIN', 'FORFEIT', 'SUPER_OVER') AND winner_team_id IS NOT NULL)
    OR (result_type IN ('TIE', 'NO_RESULT', 'ABANDONED') AND winner_team_id IS NULL)
  ),
  ADD CONSTRAINT matches_completed_has_result
    CHECK (status <> 'COMPLETED' OR result_type IS NOT NULL),
  ADD CONSTRAINT matches_override_reason_required
    CHECK (result_override_reason IS NULL OR char_length(result_override_reason) >= 5);

ALTER TABLE innings
  ADD CONSTRAINT innings_number_range CHECK (innings_number IN (1, 2)),
  ADD CONSTRAINT innings_teams_differ CHECK (batting_team_id <> bowling_team_id),
  ADD CONSTRAINT innings_runs_nonnegative
    CHECK (runs >= 0 AND byes >= 0 AND leg_byes >= 0 AND penalty_runs >= 0 AND wides >= 0 AND no_balls >= 0),
  ADD CONSTRAINT innings_balls_nonnegative CHECK (legal_balls >= 0),
  ADD CONSTRAINT innings_wickets_range CHECK (wickets BETWEEN 0 AND 30),
  ADD CONSTRAINT innings_target_positive CHECK (target_runs IS NULL OR target_runs > 0);

ALTER TABLE batting_entries
  ADD CONSTRAINT batting_runs_nonnegative
    CHECK (runs >= 0 AND balls >= 0 AND fours >= 0 AND sixes >= 0),
  ADD CONSTRAINT batting_position_positive CHECK (batting_position >= 1),
  ADD CONSTRAINT batting_fielder_pair
    CHECK (second_fielder_id IS NULL OR (fielder_id IS NOT NULL AND fielder_id <> second_fielder_id)),
  ADD CONSTRAINT batting_assist_requires_runout
    CHECK (second_fielder_id IS NULL OR dismissal_type = 'RUN_OUT');

ALTER TABLE bowling_entries
  ADD CONSTRAINT bowling_nonnegative
    CHECK (legal_balls >= 0 AND maidens >= 0 AND runs_conceded >= 0 AND wides >= 0 AND no_balls >= 0),
  ADD CONSTRAINT bowling_wickets_range CHECK (wickets BETWEEN 0 AND 10);

ALTER TABLE awards
  ADD CONSTRAINT awards_single_scope
    CHECK (num_nonnulls(tournament_id, match_id) = 1);

ALTER TABLE player_stat_cache
  ADD CONSTRAINT stat_cache_nonnegative CHECK (
    matches_played >= 0 AND wins >= 0 AND player_of_match_count >= 0
    AND batting_innings >= 0 AND runs >= 0 AND balls_faced >= 0 AND not_outs >= 0
    AND fours >= 0 AND sixes >= 0 AND high_score >= 0 AND fifties >= 0 AND hundreds >= 0
    AND bowling_innings >= 0 AND bowling_balls >= 0 AND maidens >= 0
    AND runs_conceded >= 0 AND wickets >= 0 AND best_wickets >= 0 AND best_runs_conceded >= 0
    AND catches >= 0 AND stumpings >= 0 AND run_outs_direct >= 0 AND run_outs_assisted >= 0
  ),
  ADD CONSTRAINT stat_cache_wins_le_matches CHECK (wins <= matches_played);

-- ---------------------------------------------------------------------------
-- 4. Additional unique indexes Prisma cannot express
-- ---------------------------------------------------------------------------

-- A player may only have one *active* squad at a time per tournament.
CREATE UNIQUE INDEX team_memberships_one_active_squad
  ON team_memberships (tournament_id, player_id)
  WHERE left_at IS NULL;

-- Case-insensitive e-mail uniqueness (Prisma's unique is case-sensitive).
CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email));

-- Fast public reads.
CREATE INDEX matches_tournament_status_idx ON matches (tournament_id, status);
CREATE INDEX batting_entries_player_match_idx ON batting_entries (player_id, match_id);

-- ---------------------------------------------------------------------------
-- 5. Immutable audit trail
-- ---------------------------------------------------------------------------

-- Audit/revision rows must never disappear with a user or match delete, so the
-- author FKs become RESTRICT (matches the Prisma schema).
ALTER TABLE audit_logs DROP CONSTRAINT IF EXISTS audit_logs_actor_id_fkey;
ALTER TABLE audit_logs
  ADD CONSTRAINT audit_logs_actor_id_fkey
  FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE match_revisions DROP CONSTRAINT IF EXISTS match_revisions_created_by_id_fkey;
ALTER TABLE match_revisions
  ADD CONSTRAINT match_revisions_created_by_id_fkey
  FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION public.reject_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only; % is not allowed', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'insufficient_privilege';
END
$$;

REVOKE ALL ON FUNCTION public.reject_mutation() FROM PUBLIC;

CREATE TRIGGER audit_logs_append_only
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.reject_mutation();

CREATE TRIGGER match_revisions_append_only
  BEFORE UPDATE OR DELETE ON match_revisions
  FOR EACH ROW EXECUTE FUNCTION public.reject_mutation();

-- ---------------------------------------------------------------------------
-- 6. updated_at safety net
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION public.touch_updated_at() FROM PUBLIC;

DO $touch$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users', 'players', 'tournaments', 'teams', 'matches', 'innings', 'system_settings'
  ] LOOP
    EXECUTE format(
      'CREATE TRIGGER %I_touch_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at()',
      t, t
    );
  END LOOP;
END
$touch$;

-- ---------------------------------------------------------------------------
-- 7. Least-privilege role for read-only analytics (optional, opt-in).
--    Commented out deliberately: the API uses the owner connection and
--    creating roles requires elevated privileges on managed Postgres.
-- ---------------------------------------------------------------------------
-- CREATE ROLE stepup_readonly NOLOGIN;
-- GRANT USAGE ON SCHEMA public TO stepup_readonly;
-- GRANT SELECT ON ALL TABLES IN SCHEMA public TO stepup_readonly;
-- CREATE POLICY analytics_read ON tournaments FOR SELECT TO stepup_readonly USING (true);
