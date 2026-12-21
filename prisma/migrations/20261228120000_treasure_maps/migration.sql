-- Treasure maps at the cartographers: one per city, the next comes within a day after a sale.
CREATE TABLE "TreasureStall" (
    "city" TEXT NOT NULL,
    "readyAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TreasureStall_pkey" PRIMARY KEY ("city")
);

CREATE TABLE "TreasureMap" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "x" INTEGER NOT NULL,
    "y" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TreasureMap_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TreasureMap_characterId_idx" ON "TreasureMap"("characterId");

ALTER TABLE "TreasureMap" ADD CONSTRAINT "TreasureMap_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
