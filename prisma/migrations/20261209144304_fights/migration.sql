-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "hpUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "Fight" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "monster" TEXT NOT NULL,
    "monsterHp" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Fight_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Fight_characterId_key" ON "Fight"("characterId");

-- AddForeignKey
ALTER TABLE "Fight" ADD CONSTRAINT "Fight_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
