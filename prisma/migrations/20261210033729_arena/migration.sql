-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "arenaLosses" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "arenaRating" INTEGER NOT NULL DEFAULT 1000,
ADD COLUMN     "arenaWins" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastDuelAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "DuelChallenge" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "stake" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DuelChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Boss" (
    "key" TEXT NOT NULL,
    "hp" INTEGER NOT NULL,
    "respawnAt" TIMESTAMP(3),

    CONSTRAINT "Boss_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "BossHit" (
    "id" TEXT NOT NULL,
    "bossKey" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "damage" INTEGER NOT NULL,

    CONSTRAINT "BossHit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BossReward" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "xp" INTEGER NOT NULL,
    "gold" INTEGER NOT NULL,
    "item" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BossReward_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DuelChallenge_characterId_key" ON "DuelChallenge"("characterId");

-- CreateIndex
CREATE UNIQUE INDEX "BossHit_bossKey_characterId_key" ON "BossHit"("bossKey", "characterId");

-- CreateIndex
CREATE INDEX "BossReward_characterId_idx" ON "BossReward"("characterId");

-- AddForeignKey
ALTER TABLE "DuelChallenge" ADD CONSTRAINT "DuelChallenge_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BossHit" ADD CONSTRAINT "BossHit_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BossReward" ADD CONSTRAINT "BossReward_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
