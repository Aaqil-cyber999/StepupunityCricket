-- ---------------------------------------------------------------------------
-- Public player applications
--
-- Stores self-service applications from the public registration dialog before
-- any Player row exists. Admins approve an application to create the official
-- Player record and link it back through player_id.
-- ---------------------------------------------------------------------------

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "player_applications" (
    "id" TEXT NOT NULL,
    "full_name" VARCHAR(100) NOT NULL,
    "display_name" VARCHAR(80),
    "contact_number" VARCHAR(30) NOT NULL,
    "playing_role" "PlayingRole" NOT NULL,
    "photo_url" VARCHAR(500),
    "bio" VARCHAR(2000),
    "status" "ApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "submitted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMPTZ(3),
    "reviewed_by" VARCHAR(120),
    "review_notes" VARCHAR(500),
    "player_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "player_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "player_applications_status_idx" ON "player_applications"("status");

-- CreateIndex
CREATE INDEX "player_applications_contact_number_idx" ON "player_applications"("contact_number");

-- CreateIndex
CREATE INDEX "player_applications_player_id_idx" ON "player_applications"("player_id");

-- AddForeignKey
ALTER TABLE "player_applications" ADD CONSTRAINT "player_applications_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE SET NULL ON UPDATE CASCADE;
