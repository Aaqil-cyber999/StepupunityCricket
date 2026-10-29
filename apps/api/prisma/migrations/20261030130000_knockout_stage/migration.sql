-- ---------------------------------------------------------------------------
-- Knockout stage
--
-- Tournaments can now finish with a play-off bracket:
--   * tournaments.knockout_teams - 0 = groups only, otherwise 2/4/8/16 teams
--   * matches.bracket_slot       - position in the knockout bracket
--   * MatchStage.ROUND_OF_16     - first round of a 16-team bracket
-- ---------------------------------------------------------------------------

-- AlterEnum
ALTER TYPE "MatchStage" ADD VALUE 'ROUND_OF_16' BEFORE 'QUARTER';

-- AlterTable
ALTER TABLE "tournaments" ADD COLUMN "knockout_teams" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "matches" ADD COLUMN "bracket_slot" INTEGER;

-- CreateIndex
CREATE INDEX "matches_tournament_id_stage_idx" ON "matches"("tournament_id", "stage");

-- Keep the stored bracket size inside the options offered by the app.
ALTER TABLE "tournaments"
  ADD CONSTRAINT tournaments_knockout_teams CHECK ("knockout_teams" IN (0, 2, 4, 8, 16));
