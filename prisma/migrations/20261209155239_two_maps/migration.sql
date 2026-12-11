-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "inCity" BOOLEAN NOT NULL DEFAULT true;

-- Players who were outside the old city walls are now on the world map
-- (same coordinates; the capital is the world tile [0, 0]).
UPDATE "Character" SET "inCity" = false WHERE abs("x") > 3 OR abs("y") > 3;
