-- Clans
CREATE TABLE "Clan" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "treasury" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Clan_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Clan_name_key" ON "Clan"("name");
CREATE UNIQUE INDEX "Clan_tag_key" ON "Clan"("tag");

CREATE TABLE "ClanInvite" (
    "id" TEXT NOT NULL,
    "clanId" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClanInvite_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ClanInvite_clanId_characterId_key" ON "ClanInvite"("clanId", "characterId");
CREATE INDEX "ClanInvite_characterId_idx" ON "ClanInvite"("characterId");
ALTER TABLE "ClanInvite" ADD CONSTRAINT "ClanInvite_clanId_fkey" FOREIGN KEY ("clanId") REFERENCES "Clan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClanInvite" ADD CONSTRAINT "ClanInvite_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Character" ADD COLUMN "clanId" TEXT;
ALTER TABLE "Character" ADD COLUMN "clanRank" TEXT NOT NULL DEFAULT 'member';
CREATE INDEX "Character_clanId_idx" ON "Character"("clanId");
ALTER TABLE "Character" ADD CONSTRAINT "Character_clanId_fkey" FOREIGN KEY ("clanId") REFERENCES "Clan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
