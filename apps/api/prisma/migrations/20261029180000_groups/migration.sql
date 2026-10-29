-- ---------------------------------------------------------------------------
-- Tournament groups
--
-- Adds the league-phase group pool used by the Matches & Scoring screen:
--   * tournament_groups - named group (Group A, Group B, ...) per tournament
--   * group_teams       - one group assignment per team
--   * matches.group_id  - qualifies a fixture as a group-stage match
-- ---------------------------------------------------------------------------

-- AlterTable
ALTER TABLE "matches" ADD COLUMN "group_id" TEXT;

-- CreateTable
CREATE TABLE "tournament_groups" (
    "id" TEXT NOT NULL,
    "tournament_id" TEXT NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tournament_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "group_teams" (
    "id" TEXT NOT NULL,
    "group_id" TEXT NOT NULL,
    "team_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "group_teams_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "tournament_groups_tournament_id_idx" ON "tournament_groups"("tournament_id");

-- CreateIndex
CREATE UNIQUE INDEX "tournament_groups_tournament_id_name_key" ON "tournament_groups"("tournament_id", "name");

-- CreateIndex
CREATE INDEX "group_teams_group_id_idx" ON "group_teams"("group_id");

-- CreateIndex
CREATE UNIQUE INDEX "group_teams_group_id_team_id_key" ON "group_teams"("group_id", "team_id");

-- CreateIndex
CREATE UNIQUE INDEX "group_teams_team_id_key" ON "group_teams"("team_id");

-- CreateIndex
CREATE INDEX "matches_group_id_idx" ON "matches"("group_id");

-- AddForeignKey
ALTER TABLE "tournament_groups" ADD CONSTRAINT "tournament_groups_tournament_id_fkey" FOREIGN KEY ("tournament_id") REFERENCES "tournaments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_teams" ADD CONSTRAINT "group_teams_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "tournament_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_teams" ADD CONSTRAINT "group_teams_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "tournament_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Security: match the posture of every other table (see *_security migration).
-- ---------------------------------------------------------------------------
ALTER TABLE public.tournament_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_teams ENABLE ROW LEVEL SECURITY;

DO $security$
DECLARE
  r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON public.tournament_groups FROM %I', r);
      EXECUTE format('REVOKE ALL ON public.group_teams FROM %I', r);
    END IF;
  END LOOP;
END
$security$;
