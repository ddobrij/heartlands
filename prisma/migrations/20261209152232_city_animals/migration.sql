-- AlterTable
ALTER TABLE "Fight" ADD COLUMN     "slot" INTEGER,
ADD COLUMN     "tileX" INTEGER,
ADD COLUMN     "tileY" INTEGER;

-- CreateTable
CREATE TABLE "CityAnimal" (
    "x" INTEGER NOT NULL,
    "y" INTEGER NOT NULL,
    "slot" INTEGER NOT NULL,
    "respawnAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CityAnimal_pkey" PRIMARY KEY ("x","y","slot")
);
