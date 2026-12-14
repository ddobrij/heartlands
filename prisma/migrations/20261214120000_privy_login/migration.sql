-- AlterTable
ALTER TABLE "Player" ADD COLUMN     "gameAddress" TEXT,
ADD COLUMN     "privyId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Player_privyId_key" ON "Player"("privyId");

-- CreateIndex
CREATE UNIQUE INDEX "Player_gameAddress_key" ON "Player"("gameAddress");

