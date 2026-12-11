-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "lastPvpAt" TIMESTAMP(3),
ADD COLUMN     "pvpShieldUntil" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "PlaceEvent" (
    "id" TEXT NOT NULL,
    "place" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlaceEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlaceEvent_place_createdAt_idx" ON "PlaceEvent"("place", "createdAt");

-- CreateIndex
CREATE INDEX "PlaceEvent_createdAt_idx" ON "PlaceEvent"("createdAt");

-- CreateIndex
CREATE INDEX "PlaceEvent_authorId_createdAt_idx" ON "PlaceEvent"("authorId", "createdAt");

