import "server-only";
import { db } from "@/server/db/client";
import { jsonError } from "@/server/auth/request";
import { SCROLL_RULES, SPELLS, isSpellKey, scrollSpell, type SpellDef } from "@/content/spells";
import type { ItemKey } from "@/content/items";
import { NotEnough, saveCharacter, takeItems, BagFull } from "./inventory";
import { loadAction } from "./load";
import { Conflict, loadView } from "./view";

/** POST /api/scroll — { item }: read a scroll from the bag and learn its spell; { forget }: forget a scroll spell for gold. */
export async function readScroll(request: Request) {
  const loaded = await loadAction(request);
  if (loaded.error) return loaded.error;
  const { character, body } = loaded;
  if (typeof body.forget === "string") return forget(character, body.forget);
  const item = typeof body.item === "string" ? body.item : "";
  const key = scrollSpell(item);
  if (!key) return jsonError("That is not a scroll.", 400);
  const s: SpellDef = SPELLS[key];
  if (character.fight) return jsonError("Not during a fight.", 400);
  if (character.scrolls.includes(key)) return jsonError(`You already know ${s.name}.`, 400);
  if (character.level < s.level) return jsonError(`You can read it from level ${s.level}.`, 400);
  if (character.scrolls.length >= SCROLL_RULES.slots) {
    return jsonError(`Your spellbook holds only ${SCROLL_RULES.slots} spells from scrolls. Forget one first (Spellbook on the hero page).`, 400);
  }
  try {
    await db.$transaction(async (tx) => {
      await takeItems(tx, character.id, { [item as ItemKey]: 1 });
      await saveCharacter(tx, character, { scrolls: { push: key } });
    });
  } catch (err) {
    if (err instanceof BagFull) return jsonError("Your bag is full. Sell something or store it in the bank or at home.", 400);
    if (err instanceof NotEnough) return jsonError("It is not in your bag.", 400);
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    throw err;
  }
  const now = new Date();
  return Response.json({ character: await loadView(character.id, now), log: [`The scroll crumbles as you read it. You learn ${s.name}!`] });
}

async function forget(character: Awaited<ReturnType<typeof loadAction>>["character"] & object, key: string) {
  if (!isSpellKey(key) || !character.scrolls.includes(key)) return jsonError("You do not know that spell from a scroll.", 400);
  if (character.fight) return jsonError("Not during a fight.", 400);
  const gold = character.level * SCROLL_RULES.forgetGoldPerLevel;
  if (character.gold < gold) return jsonError(`Forgetting costs ${gold} gold.`, 400);
  try {
    await db.$transaction(async (tx) => {
      await saveCharacter(tx, character, {
        scrolls: character.scrolls.filter((k) => k !== key),
        gold: { decrement: gold },
        ...(character.aura === key ? { aura: null, auraUntil: null } : {}),
      });
    });
  } catch (err) {
    if (err instanceof Conflict) return jsonError("Too fast — try again.", 409);
    throw err;
  }
  return Response.json({
    character: await loadView(character.id, new Date()),
    log: [`You forget ${SPELLS[key].name}. Room for a new scroll. (−${gold} gold)`],
  });
}
