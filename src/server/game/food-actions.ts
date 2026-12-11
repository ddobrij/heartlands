import "server-only";
import { ALCHEMY } from "@/content/alchemy";
import { EAT_MAX, foodOf } from "@/content/food";
import { ITEMS, type ItemKey } from "@/content/items";
import { STAMINA_REGEN_SECONDS } from "@/content/world";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { hpPeriod, hpRegen, manaPeriod, manaRegen } from "./character-view";
import { NotEnough, saveCharacter, takeItems } from "./inventory";
import { loadAction } from "./load";
import { regenSettle } from "./regen";
import { Conflict, loadView } from "./view";

/** POST /api/eat — { item, quantity? }: eat herbs or nuts from the bag. Poison hurts, but never kills. */
export async function eat(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (character.fight) return jsonError("Not during a fight.", 400);
  const item = typeof body.item === "string" ? body.item : "";
  const food = foodOf(item);
  if (!food) return jsonError("You cannot eat that.", 400);
  const n = body.quantity === undefined ? 1 : Number(body.quantity);
  if (!Number.isInteger(n) || n < 1 || n > EAT_MAX) return jsonError(`From 1 to ${EAT_MAX}.`, 400);

  const now = new Date();
  const hp = regenSettle(hpRegen(character), now, hpPeriod(character));
  const mana = regenSettle(manaRegen(character), now, manaPeriod(character));
  const stamina = regenSettle({ value: character.stamina, max: character.maxStamina, updatedAt: character.staminaUpdatedAt }, now, STAMINA_REGEN_SECONDS);
  const hpNow = Math.max(1, Math.min(character.maxHp, hp.value + food.life * n) - food.poison * n);
  const data = {
    hp: hpNow,
    hpUpdatedAt: hp.updatedAt,
    mana: Math.min(character.maxMana, mana.value + food.mana * n),
    manaUpdatedAt: mana.updatedAt,
    stamina: Math.min(character.maxStamina, stamina.value + food.stamina * n),
    staminaUpdatedAt: stamina.updatedAt,
    buffAttack: Math.min(ALCHEMY.maxBuff, character.buffAttack + food.attack * n),
    buffDefense: Math.min(ALCHEMY.maxBuff, character.buffDefense + food.defense * n),
  };
  const name = ITEMS[item as ItemKey].name;
  const log = [n === 1 ? `You eat the ${name}.` : `You eat ${n} ${name}.`];
  if (hpNow !== hp.value) log.push(hpNow > hp.value ? `+${hpNow - hp.value} health.` : `−${hp.value - hpNow} health.`);
  if (food.poison) log.push(hpNow === 1 ? "The poison burns your throat. You barely stay on your feet." : "Bitter! The poison burns your throat.");
  if (data.mana > mana.value) log.push(`+${data.mana - mana.value} mana.`);
  if (data.stamina > stamina.value) log.push(`+${data.stamina - stamina.value} stamina.`);
  if (data.buffAttack > character.buffAttack) log.push(`Attack +${data.buffAttack - character.buffAttack} until the end of your next fight.`);
  if (data.buffDefense > character.buffDefense) log.push(`Defense +${data.buffDefense - character.buffDefense} until the end of your next fight.`);

  try {
    await db.$transaction(async (tx) => {
      await saveCharacter(tx, character, data);
      await takeItems(tx, character.id, { [item as ItemKey]: n });
    });
  } catch (err) {
    if (err instanceof NotEnough) return jsonError(`You have fewer ${name}.`, 400);
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    throw err;
  }
  return Response.json({ character: await loadView(character.id, now), log });
}
