import "server-only";
import { guildDay } from "@/content/guild";
import { SHOP_GOODS, goodName } from "@/content/shop";
import { db } from "@/server/db/client";
import { countGold } from "./gold-count";
import { jsonError } from "@/server/auth/request";
import { boughtToday, elixirStats, goodPrice } from "./shop-rules";
import { giveItems, saveCharacter, BagFull } from "./inventory";
import { loadAction } from "./load";
import { Conflict, loadView } from "./view";
import { atBuilding } from "./world";

/** POST /api/shop — { good, quantity }: buy at the Herbalist's Stall. */
export async function shop(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("You are in a fight!", 400);
  if (!atBuilding(character, "herbshop")) return jsonError("Go to the Herbalist's Stall first.", 400);
  const good = SHOP_GOODS.find((g) => g.key === body.good);
  const quantity = Number(body.quantity ?? 1);
  if (!good || !Number.isInteger(quantity) || quantity < 1 || quantity > 100) return jsonError("What and how many?", 400);
  const day = guildDay(new Date());
  const n = boughtToday(character.shopBought, day);
  const left = good.perDay - (n[good.key] ?? 0);
  if (quantity > left) return jsonError(left > 0 ? `Only ${left} more today.` : "Sold out for you today. Come back tomorrow.", 400);
  const price = goodPrice(good) * quantity;
  if (character.gold < price) return jsonError(`It costs ${price} gold.`, 400);

  try {
    await db.$transaction(async (tx) => {
      await saveCharacter(tx, character, { gold: { decrement: price }, shopBought: { day, n: { ...n, [good.key]: (n[good.key] ?? 0) + quantity } } });
      if (good.kind === "item") await giveItems(tx, character.id, { [good.item]: quantity });
      else {
        const stats = elixirStats(good);
        await tx.elixir.upsert({
          where: { characterId_place_life_mana_attack_defense_stamina_poison: { characterId: character.id, place: "", ...stats, poison: 0 } },
          create: { characterId: character.id, ...stats, quantity },
          update: { quantity: { increment: quantity } },
        });
      }
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    if (err instanceof BagFull) return jsonError(err.text, 400);
    throw err;
  }
  countGold(["spent", "herbalist", price]);
  return Response.json({ character: await loadView(character.id), log: [`You buy ${quantity} ${goodName(good)} for ${price} gold.`] });
}
