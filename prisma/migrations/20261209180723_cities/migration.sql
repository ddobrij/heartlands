-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "city" TEXT NOT NULL DEFAULT 'hearthmere',
ADD COLUMN     "travelMaps" TEXT[] DEFAULT ARRAY[]::TEXT[];
