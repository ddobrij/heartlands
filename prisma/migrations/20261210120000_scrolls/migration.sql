-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "aura" TEXT,
ADD COLUMN     "auraUntil" TIMESTAMP(3),
ADD COLUMN     "scrolls" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Fight" ADD COLUMN     "form" TEXT,
ADD COLUMN     "summon" TEXT,
ADD COLUMN     "summonTurns" INTEGER NOT NULL DEFAULT 0;
