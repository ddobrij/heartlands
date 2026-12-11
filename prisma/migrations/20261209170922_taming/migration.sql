-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "pet" TEXT,
ADD COLUMN     "petUntil" TIMESTAMP(3),
ADD COLUMN     "taming" INTEGER NOT NULL DEFAULT 10;
