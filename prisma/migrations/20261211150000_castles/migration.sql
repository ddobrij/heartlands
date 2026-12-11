-- CreateTable
CREATE TABLE "Castle" (
    "key" TEXT NOT NULL,
    "ownerClanId" TEXT,
    "gateHp" INTEGER NOT NULL,
    "citadelHp" INTEGER NOT NULL,
    "siegeAt" TIMESTAMP(3),
    "takenAt" TIMESTAMP(3),

    CONSTRAINT "Castle_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "Castle_ownerClanId_idx" ON "Castle"("ownerClanId");

-- AddForeignKey
ALTER TABLE "Castle" ADD CONSTRAINT "Castle_ownerClanId_fkey" FOREIGN KEY ("ownerClanId") REFERENCES "Clan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
