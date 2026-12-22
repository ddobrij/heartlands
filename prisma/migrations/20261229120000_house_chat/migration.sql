-- The house chat: a tenant's request to join it, and when they last asked.
ALTER TABLE "HouseKey" ADD COLUMN "chat" TEXT;
ALTER TABLE "HouseKey" ADD COLUMN "chatAskedAt" TIMESTAMP(3);
