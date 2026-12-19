-- Upgrades repeat the recipe: what a piece was made of, and its base power and level.
ALTER TABLE "Gear" ADD COLUMN "recipe" JSONB;
ALTER TABLE "Gear" ADD COLUMN "basePower" INTEGER;
ALTER TABLE "Gear" ADD COLUMN "baseLevel" INTEGER;
