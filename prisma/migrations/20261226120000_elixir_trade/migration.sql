-- Elixirs and poison vials can go by post and be sold at the market.
ALTER TABLE "Message" ADD COLUMN "parcelElixirs" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "MarketLot" ADD COLUMN "elixirId" TEXT;
CREATE UNIQUE INDEX "MarketLot_elixirId_key" ON "MarketLot"("elixirId");
