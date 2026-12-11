-- CreateTable
CREATE TABLE "AuctionLot" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "item" TEXT,
    "gearId" TEXT,
    "quantity" INTEGER NOT NULL,
    "startPrice" INTEGER NOT NULL,
    "buyout" INTEGER,
    "bid" INTEGER,
    "bidderId" TEXT,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuctionLot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AuctionLot_gearId_key" ON "AuctionLot"("gearId");

-- CreateIndex
CREATE INDEX "AuctionLot_endsAt_idx" ON "AuctionLot"("endsAt");

-- CreateIndex
CREATE INDEX "AuctionLot_sellerId_idx" ON "AuctionLot"("sellerId");

-- CreateIndex
CREATE INDEX "AuctionLot_bidderId_idx" ON "AuctionLot"("bidderId");

-- AddForeignKey
ALTER TABLE "AuctionLot" ADD CONSTRAINT "AuctionLot_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
