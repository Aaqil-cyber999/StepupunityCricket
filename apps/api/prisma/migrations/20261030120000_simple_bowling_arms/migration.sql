-- ---------------------------------------------------------------------------
-- Simplified bowling arm options
--
-- The admin player form now offers just "Right arm" and "Left arm" alongside
-- "Does not bowl". Keep the detailed historical values so existing players
-- still validate and display correctly.
-- ---------------------------------------------------------------------------

ALTER TYPE "BowlingStyle" ADD VALUE IF NOT EXISTS 'RIGHT_ARM';
ALTER TYPE "BowlingStyle" ADD VALUE IF NOT EXISTS 'LEFT_ARM';
