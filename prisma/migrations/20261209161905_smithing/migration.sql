-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "smithing" INTEGER NOT NULL DEFAULT 10;

-- CreateTable
CREATE TABLE "Gear" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "power" INTEGER NOT NULL,
    "level" INTEGER NOT NULL,
    "durability" INTEGER NOT NULL,
    "maxDurability" INTEGER NOT NULL,
    "maker" TEXT NOT NULL,
    "metals" TEXT NOT NULL,
    "equipped" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Gear_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Gear_ownerId_idx" ON "Gear"("ownerId");

-- AddForeignKey
ALTER TABLE "Gear" ADD CONSTRAINT "Gear_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
