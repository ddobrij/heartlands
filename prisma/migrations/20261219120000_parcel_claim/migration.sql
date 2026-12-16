-- Parcels wait in the letter until taken; their gold goes to the bank.
ALTER TABLE "Message" ADD COLUMN "parcelGold" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Message" ADD COLUMN "parcelItems" JSONB;
ALTER TABLE "Message" ADD COLUMN "parcelGear" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Message" ADD COLUMN "claimedAt" TIMESTAMP(3);
