-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "innRests" TIMESTAMP(3)[] DEFAULT ARRAY[]::TIMESTAMP(3)[];

