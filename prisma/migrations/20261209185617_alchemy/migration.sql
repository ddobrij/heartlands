-- AlterTable
ALTER TABLE "Character" ADD COLUMN     "alchemy" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "buffAttack" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "buffDefense" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "Elixir" (
    "id" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "life" INTEGER NOT NULL DEFAULT 0,
    "mana" INTEGER NOT NULL DEFAULT 0,
    "attack" INTEGER NOT NULL DEFAULT 0,
    "defense" INTEGER NOT NULL DEFAULT 0,
    "stamina" INTEGER NOT NULL DEFAULT 0,
    "quantity" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Elixir_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Elixir_characterId_life_mana_attack_defense_stamina_key" ON "Elixir"("characterId", "life", "mana", "attack", "defense", "stamina");

-- AddForeignKey
ALTER TABLE "Elixir" ADD CONSTRAINT "Elixir_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
