-- Elixirs and poison vials can lie in the bank vault or a house chest, not only in the first-aid kit.
ALTER TABLE "Elixir" ADD COLUMN "place" TEXT NOT NULL DEFAULT '';
DROP INDEX "Elixir_characterId_life_mana_attack_defense_stamina_poison_key";
CREATE UNIQUE INDEX "Elixir_characterId_place_life_mana_attack_defense_stamina_poison_key" ON "Elixir"("characterId", "place", "life", "mana", "attack", "defense", "stamina", "poison");
CREATE INDEX "Elixir_place_idx" ON "Elixir"("place");
