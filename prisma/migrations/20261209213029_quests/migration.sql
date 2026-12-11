-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "quests" TEXT[] DEFAULT ARRAY[]::TEXT[];
