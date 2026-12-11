-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "amulet" TEXT,
ADD COLUMN     "bracelet" TEXT,
ADD COLUMN     "enchanting" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "jewelcraft" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "lifeBonus" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "manaBonus" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "ring" TEXT;

-- AlterTable
ALTER TABLE "Gear" ADD COLUMN     "gemmedBy" TEXT,
ADD COLUMN     "gems" TEXT[] DEFAULT ARRAY[]::TEXT[];
