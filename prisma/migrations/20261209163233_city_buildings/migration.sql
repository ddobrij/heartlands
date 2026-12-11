-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "bankGold" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "trading" INTEGER NOT NULL DEFAULT 10;

-- AlterTable
ALTER TABLE "Gear" ADD COLUMN     "listed" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "parcel" TEXT;

-- CreateTable
CREATE TABLE "BankItem" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "item" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "BankItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketLot" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "item" TEXT,
    "gearId" TEXT,
    "quantity" INTEGER NOT NULL,
    "price" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MarketLot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChestItem" (
    "item" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "ChestItem_pkey" PRIMARY KEY ("item")
);

-- CreateTable
CREATE TABLE "ChestTake" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChestTake_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BankItem_characterId_item_key" ON "BankItem"("characterId", "item");

-- CreateIndex
CREATE INDEX "ChatMessage_createdAt_idx" ON "ChatMessage"("createdAt");

-- CreateIndex
CREATE INDEX "ChatMessage_authorId_createdAt_idx" ON "ChatMessage"("authorId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "MarketLot_gearId_key" ON "MarketLot"("gearId");

-- CreateIndex
CREATE INDEX "MarketLot_createdAt_idx" ON "MarketLot"("createdAt");

-- CreateIndex
CREATE INDEX "MarketLot_sellerId_idx" ON "MarketLot"("sellerId");

-- CreateIndex
CREATE INDEX "ChestTake_characterId_createdAt_idx" ON "ChestTake"("characterId", "createdAt");

-- AddForeignKey
ALTER TABLE "BankItem" ADD CONSTRAINT "BankItem_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketLot" ADD CONSTRAINT "MarketLot_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChestTake" ADD CONSTRAINT "ChestTake_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
