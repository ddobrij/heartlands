-- CreateTable
CREATE TABLE "House" (
    "id" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "x" INTEGER NOT NULL,
    "y" INTEGER NOT NULL,
    "ownerId" TEXT,
    "name" TEXT,
    "level" INTEGER NOT NULL DEFAULT 1,
    "rentPrice" INTEGER NOT NULL DEFAULT 0,
    "salePrice" INTEGER NOT NULL DEFAULT 0,
    "boughtAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "House_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HouseItem" (
    "id" TEXT NOT NULL,
    "houseId" TEXT NOT NULL,
    "item" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "HouseItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HouseKey" (
    "id" TEXT NOT NULL,
    "houseId" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HouseKey_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "House_ownerId_idx" ON "House"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "House_city_x_y_key" ON "House"("city", "x", "y");

-- CreateIndex
CREATE UNIQUE INDEX "HouseItem_houseId_item_key" ON "HouseItem"("houseId", "item");

-- CreateIndex
CREATE INDEX "HouseKey_characterId_idx" ON "HouseKey"("characterId");

-- CreateIndex
CREATE UNIQUE INDEX "HouseKey_houseId_characterId_key" ON "HouseKey"("houseId", "characterId");

-- AddForeignKey
ALTER TABLE "House" ADD CONSTRAINT "House_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Character"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HouseItem" ADD CONSTRAINT "HouseItem_houseId_fkey" FOREIGN KEY ("houseId") REFERENCES "House"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HouseKey" ADD CONSTRAINT "HouseKey_houseId_fkey" FOREIGN KEY ("houseId") REFERENCES "House"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HouseKey" ADD CONSTRAINT "HouseKey_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;

