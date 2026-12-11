ALTER TABLE "Elixir" ADD COLUMN "poison" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Fight" ADD COLUMN "venom" INTEGER NOT NULL DEFAULT 0;
DROP INDEX "Elixir_characterId_life_mana_attack_defense_stamina_key";
CREATE UNIQUE INDEX "Elixir_characterId_life_mana_attack_defense_stamina_poison_key" ON "Elixir"("characterId", "life", "mana", "attack", "defense", "stamina", "poison");
