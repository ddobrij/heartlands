-- CreateTable
CREATE TABLE "ClanRequest" (
    "id" TEXT NOT NULL,
    "clanId" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClanRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClanRequest_characterId_idx" ON "ClanRequest"("characterId");

-- CreateIndex
CREATE UNIQUE INDEX "ClanRequest_clanId_characterId_key" ON "ClanRequest"("clanId", "characterId");

-- AddForeignKey
ALTER TABLE "ClanRequest" ADD CONSTRAINT "ClanRequest_clanId_fkey" FOREIGN KEY ("clanId") REFERENCES "Clan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClanRequest" ADD CONSTRAINT "ClanRequest_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
