// Gems and worn artifacts: pure rules, randomness through `rng`.

import { ITEMS, type ItemDef, type ItemKey } from "@/content/items";
import { ARTIFACT_SLOTS, BREAKDOWN, JEWELS, PERCENT_STATS, RECIPES, SIZES, STAT_LABEL, STONES, recipeId, type ArtifactSlot, type Bonus, type BonusStat, type Recipe, type Stone } from "@/content/jewels";
import type { Rng } from "./combat";
import { signatureBonus, signatureOf, sigFor } from "./runes";

const def = (key: string) => (Object.hasOwn(ITEMS, key) ? (ITEMS[key as ItemKey] as ItemDef) : null);

export const gemOf = (key: string) => def(key)?.gem ?? null;
export const wearOf = (key: string) => def(key)?.wear ?? null;

/** The item key of a stone of this size. */
export function gemKey(stone: Stone, size: number): ItemKey {
  if (stone === "pearl" && size === 3) return "river_pearl";
  return `${SIZES[size].label}_${stone}` as ItemKey;
}

/** The next size up, or null for the biggest. */
export function nextGem(key: string): ItemKey | null {
  const g = gemOf(key);
  if (!g || g.size >= SIZES.length - 1) return null;
  return gemKey(g.stone, g.size + 1);
}

/** What one gem adds and its level. */
export function gemStats(key: string): { stat: BonusStat; bonus: number; level: number } | null {
  const g = gemOf(key);
  if (!g) return null;
  return { stat: STONES[g.stone].stat, bonus: STONES[g.stone].sizes?.[g.size] ?? SIZES[g.size].bonus, level: SIZES[g.size].level };
}

/** Parts of great creatures (hearts, souls, the dragon's paw and tongue): set into gear they give only their first stat. */
export const isCreaturePart = (key: string) => /^(heart_of_|soul_of_)/.test(key) || key === "dragon_paw" || key === "dragon_tongue";

/** Highest level a hide counts as when set into gear (its quality, at most this). */
const HIDE_SET_MAX_LEVEL = 50;

/** What one thing set into gear adds and its level: a gem its stone's stat, a creature part its first stat, a hide Defense = its quality. */
export function setStats(key: string): { stat: BonusStat; bonus: number; level: number } | null {
  const gem = gemStats(key);
  if (gem) return gem;
  const d = def(key);
  if (!d) return null;
  if (d.wear && isCreaturePart(key)) {
    const first = Object.entries(d.wear.bonus)[0] as [BonusStat, number] | undefined;
    return first ? { stat: first[0], bonus: first[1], level: d.wear.level } : null;
  }
  if (d.hide) return { stat: "defense", bonus: d.hide, level: Math.min(HIDE_SET_MAX_LEVEL, d.hide) };
  return null;
}

export function combineChance(skill: number) {
  return Math.min(JEWELS.combineMax, JEWELS.combineBase + skill * JEWELS.combinePerSkill);
}

export function setChance(enchanting: number, gemLevel: number) {
  return Math.min(JEWELS.setMax, Math.ceil((enchanting * JEWELS.setFactor) / Math.sqrt(gemLevel)));
}

export const ENHANCED_TEXT = "This piece is already enhanced.";

/** Is something already set into this piece (a gem or a rune signature)? Only one enhancement per piece. */
export const isEnhanced = (piece: { gems: string[]; signature?: string | null }) => piece.gems.length >= JEWELS.gemsPerGear || !!piece.signature;

/** Can this gem, creature part or hide go into a piece with these gems (and maybe a signature)? */
export function canSet(gems: string[], gem: string, signature: string | null = null): string | null {
  if (!setStats(gem)) return "That cannot be set into gear.";
  if (isEnhanced({ gems, signature })) return ENHANCED_TEXT;
  return null;
}

/** All worn-artifact keys, by level. */
/** Rare-recipe artifacts never come out of melting. */
/** One-of-a-kind artifacts (boss drops and custom pieces): not made, melted or broken, one worn at a time. */
/** Artifacts given by the realm's keepers to the first heroes past level 50: their details say so. */
export const KEEPERS_GIFTS: readonly string[] = ["star_of_heaven", "heartstone", "ring_of_fair_balance"];
export const ONE_OF_A_KIND: readonly string[] = ["champions_horn", ...KEEPERS_GIFTS];
export const ARTIFACTS = (Object.keys(ITEMS) as ItemKey[]).filter((k) => wearOf(k) && !ONE_OF_A_KIND.includes(k) && !RECIPES.some((r) => r.make === k));

/** What melting 3 of these may give: things a little cheaper and a little dearer than the target (3 × the price + meltProfit %),
 *  and the chance (%) of a dearer one that makes the average hit the target. When Jewelcraft opens nothing that dear,
 *  only the dearest open ones, so it never brings more. */
export function meltChoice(item: ItemKey, skill: number) {
  const price = (k: ItemKey) => ITEMS[k].price;
  const target = price(item) * JEWELS.artifactsToCombine * (1 + JEWELS.meltProfit / 100);
  const top = Math.max(JEWELS.artifactMinLevel, Math.floor(skill / JEWELS.artifactLevelShare));
  const open = ARTIFACTS.filter((k) => wearOf(k)!.level <= top);
  const under = open.filter((k) => price(k) <= target);
  const over = open.filter((k) => price(k) > target);
  const from = Math.min(target * JEWELS.meltBand, Math.max(...under.map(price)));
  const upTo = Math.max(target / JEWELS.meltBand, Math.min(...over.map(price)));
  const cheap = under.filter((k) => price(k) >= from);
  const dear = over.filter((k) => price(k) <= upTo);
  const mean = (list: ItemKey[]) => list.reduce((sum, k) => sum + price(k), 0) / list.length;
  const dearChance = dear.length ? (100 * (target - mean(cheap))) / (mean(dear) - mean(cheap)) : 0;
  return { cheap, dear, dearChance, target };
}

/** Melting 3 identical artifacts: a random one worth about as much, up to Jewelcraft / 2 levels. Plain dice: luck must not make it dearer. */
export function meltArtifacts(item: ItemKey, skill: number, rng: Rng): ItemKey {
  const { cheap, dear, dearChance } = meltChoice(item, skill);
  const list = rng.chance(dearChance) ? dear : cheap;
  return list[rng.int(0, list.length - 1)];
}

export const emptyBonus = (): Required<Bonus> => ({ attack: 0, defense: 0, agility: 0, strength: 0, life: 0, mana: 0, stamina: 0, energy: 0, knowledge: 0, accuracy: 0, ripper: 0, poison: 0, block: 0, reflect: 0, absorb: 0, xp: 0, gold: 0, hunting: 0, ripperPct: 0, prospecting: 0, mining: 0, delving: 0, herbalism: 0, woodcutting: 0, fishing: 0, alchemy: 0, luck: 0 });

/** Unique artifacts: the Jeweller's rare-recipe pieces and the Champion's Horn. Only one of each may be worn. */
/** Unique: boss drops and custom pieces only. Crafted artifacts are not unique: wear as many as you like. */
export const isUnique = (key: string) => ONE_OF_A_KIND.includes(key);

/** What a thing gives when worn in an artifact slot: rings, bracelets, amulets and also plain gems. */
export function wornStats(key: string): { level: number; bonus: Bonus; gem: boolean } | null {
  const w = wearOf(key);
  if (w) return { level: w.level, bonus: w.bonus, gem: false };
  const g = gemStats(key);
  if (g) return { level: g.level, bonus: { [g.stat]: g.bonus }, gem: true };
  return null;
}

type Worn = { art1?: string | null; art2?: string | null; art3?: string | null };

/** Why this thing may not go into that slot (or null). Two of the same are fine, unless it is unique. */
export function wearRefusal(worn: Worn, slot: ArtifactSlot, key: string, level: number): string | null {
  const s = wornStats(key);
  if (!s) return "You cannot wear that.";
  if (s.level > level) return `You can wear it from level ${s.level}.`;
  if (isUnique(key) && ARTIFACT_SLOTS.some((x) => x !== slot && worn[x] === key)) return "It is a unique artifact: you already wear one.";
  return null;
}

/** What worn artifacts and gems add. */
export function artifactBonus(c: Worn) {
  const total = emptyBonus();
  for (const slot of ARTIFACT_SLOTS) {
    const key = c[slot];
    const w = key ? wornStats(key) : null;
    if (!w) continue;
    for (const [stat, n] of Object.entries(w.bonus) as [BonusStat, number][]) total[stat] += n;
  }
  return total;
}

/** What gems (and other things set in) and signatures on worn gear add (they keep working even if the piece breaks). */
export function gemBonus(gear: { equipped: boolean; level?: number; gems?: string[]; signature?: string | null }[], hero: { heroClass?: string | null; mastery?: string | null; level?: number } = {}) {
  const total = emptyBonus();
  for (const g of gear) {
    if (!g.equipped) continue;
    const sig = signatureOf(g.signature);
    // A newcomers' word falls silent past its level (a hero of unknown level counts as past it).
    const young = !sig?.maxLevel || (hero.level !== undefined && hero.level <= sig.maxLevel);
    const sb = sig && young && (!sig.cls || sigFor(sig, hero)) ? signatureBonus(g.signature, g.level) : emptyBonus();
    for (const k of Object.keys(total) as BonusStat[]) total[k] += sb[k];
    for (const key of g.gems ?? []) {
      const s = setStats(key);
      if (s) total[s.stat] += s.bonus;
    }
  }
  return total;
}

/** "Life +35, Attack +15". */
export function bonusText(b: Bonus) {
  return (Object.entries(b) as [BonusStat, number][])
    .filter(([, n]) => n)
    .map(([s, n]) => `${STAT_LABEL[s] ?? s} ${n > 0 ? "+" : "−"}${Math.abs(n)}${PERCENT_STATS.includes(s) ? "%" : ""}`)
    .join(", ");
}

/** What breaking this worn artifact gives back, or null if it cannot be broken. */
export function breakdownOf(key: string, rng: Rng): Partial<Record<ItemKey, number>> | null {
  const w = wearOf(key);
  if (!w || ONE_OF_A_KIND.includes(key)) return null;
  const tier = BREAKDOWN.find((t) => w.level >= t.fromLevel)!;
  const main = (Object.entries(w.bonus) as [BonusStat, number][]).sort((a, b) => b[1] - a[1])[0][0];
  // Knowledge and Luck stones are no gem settings: they cannot be broken into gems.
  const stone = (Object.keys(STONES) as Stone[]).find((st) => STONES[st].stat === main);
  if (!stone) return null;
  const out: Partial<Record<ItemKey, number>> = { [`${tier.size}_${stone}` as ItemKey]: tier.gems };
  const shards: ItemKey[] = [w.bonus.life ? "shard_of_life" : null, w.bonus.mana ? "shard_of_magic" : null, "shard_of_luck", "shard_of_knowledge"].filter(Boolean) as ItemKey[];
  for (let i = 0; i < tier.shards; i++) {
    const k = shards[rng.int(0, shards.length - 1)];
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

/** Every gem that can grow: five of a size make one of the next. */
export const GEM_STEPS: Recipe[] = (Object.keys(ITEMS) as ItemKey[]).flatMap((k) => {
  const next = nextGem(k);
  return next ? [{ id: `grow_${k}`, make: next, parts: { [k]: JEWELS.gemsToCombine } }] : [];
});

/** All the work done at the Jeweller's table: growing gems and the rare recipes. */
export const TABLE_WORK: Recipe[] = [...GEM_STEPS, ...RECIPES];
export const tableWork = (id: unknown) => TABLE_WORK.find((r) => recipeId(r) === id) ?? null;

type Laid = Record<string, number>;
const kindsOf = (laid: Laid) => Object.keys(laid).filter((k) => laid[k] > 0);

/** How many times this work can be tried with these things. */
export const triesFrom = (r: Recipe, things: Laid) => Math.min(...Object.entries(r.parts).map(([k, n]) => Math.floor((things[k] ?? 0) / n)));

/** What exactly these things on the table make (two recipes may share the same parts). */
export function madeFrom(laid: Laid): Recipe[] {
  const kinds = kindsOf(laid);
  return TABLE_WORK.filter((r) => Object.keys(r.parts).length === kinds.length && kinds.every((k) => k in r.parts) && triesFrom(r, laid) > 0);
}

/** What these things may become once more is laid beside them. */
export function mayBecome(laid: Laid): Recipe[] {
  const kinds = kindsOf(laid);
  if (kinds.length === 0) return [];
  return TABLE_WORK.filter((r) => kinds.every((k) => k in r.parts));
}

/** The tries asked for: a whole number from 1 to JEWELS.maxTries, or null. Nothing asked is one try. */
export function readTries(v: unknown): number | null {
  if (v === undefined) return 1;
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= JEWELS.maxTries ? v : null;
}
