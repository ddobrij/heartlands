-- The Door spell: where the hero's open door stands (null when none).
ALTER TABLE "Character" ADD COLUMN "doorX" INTEGER;
ALTER TABLE "Character" ADD COLUMN "doorY" INTEGER;
ALTER TABLE "Character" ADD COLUMN "doorInCity" BOOLEAN;
ALTER TABLE "Character" ADD COLUMN "doorCity" TEXT;
