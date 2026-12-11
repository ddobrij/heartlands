-- AlterTable
ALTER TABLE "Character" DROP COLUMN "pvpShieldUntil",
ADD COLUMN     "cityLockUntil" TIMESTAMP(3);

