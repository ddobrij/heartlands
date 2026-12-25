-- Counted deals of a pair of heroes in a day. Rows made before this were one deal each.
ALTER TABLE "TradeDay" ADD COLUMN "deals" INTEGER NOT NULL DEFAULT 1;

-- The price from which a sale of this lot may raise Trading, set when it is put up (empty on older lots).
ALTER TABLE "MarketLot" ADD COLUMN "tradeFrom" INTEGER;
ALTER TABLE "AuctionLot" ADD COLUMN "tradeFrom" INTEGER;

-- Every try for +1 Trading, at the pawnshop and from deals, to watch how the skill grows.
CREATE TABLE "TradeTry" (
    "id" SERIAL NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "heroId" TEXT NOT NULL,
    "withId" TEXT,
    "side" TEXT NOT NULL,
    "skill" INTEGER NOT NULL,
    "won" BOOLEAN NOT NULL,

    CONSTRAINT "TradeTry_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TradeTry_at_idx" ON "TradeTry"("at");
