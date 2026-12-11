-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "guildDone" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "guildTask" JSONB;
