// Combat rules. Pure functions: randomness comes in through `rng`, so tests
// can use fixed rolls while the server uses the cryptographic RNG.

import type { ItemKey } from "@/content/items";
import { worldTile } from "./world";
import { COMBAT, MONSTERS, WILD_ZONES, type MonsterDef, type MonsterKey, HUNTING, encounterChance } from "@/content/monsters";
import { totalXpForLevel } from "./leveling";
import { COMPANION, TAMING, isCompanion } from "@/content/taming";
import { gearDurability, gearName, poisonDamage } from "./smithing";
import { GEAR_KINDS, type GearKind } from "@/content/smithing";
import { LOOT, LOOT_ARTIFACTS, RARE_GEAR, cityLootChance, itemLevel, lootChance } from "@/content/loot";
import { SCROLL_SPELLS, SPELLS, SPELL_RULES, scrollItem, type SpellDef } from "@/content/spells";
import { SPECIAL, type Bonus } from "@/content/jewels";
import { TRIAL } from "@/content/classes";

export type Rng = {
  int: (min: number, max: number) => number;
  chance: (percent: number) => boolean;
};

export type Fighter = {
  strength: number;
  attack: number;
  agility: number;
  defense: number;
  /** Extra critical-hit chance (%), e.g. from a bow. */
  critBonus?: number;
  /** Rare gear bonuses (see SPECIAL). */
  accuracy?: number;
  block?: number;
  reflect?: number;
  /** Only this share (%) of damage gets through (monsters with a hard hide). */
  hide?: number;
  /** A hero's own hit chance (%) before the foe dodges (see hitChance); monsters have none and always hit. */
  hit?: number;
};

/**
 * A hero's own hit chance (%), from agility's share (%) of strength + agility: the more strength
 * outweighs agility, the more blows go wide. hitFloor with no agility, hitMid at hitMidShare%, hitMax from hitMaxShare%.
 * Accuracy adds accuracyHit% per point on top, never above hitMax.
 */
export function hitChance(strength: number, agility: number, accuracy = 0) {
  const a = Math.max(0, agility);
  const share = (100 * a) / Math.max(1, Math.max(0, strength) + a);
  const { hitFloor, hitMid, hitMidShare, hitMax, hitMaxShare } = COMBAT;
  const own =
    share <= hitMidShare
      ? hitFloor + ((hitMid - hitFloor) * share) / hitMidShare
      : hitMid + ((hitMax - hitMid) * (share - hitMidShare)) / (hitMaxShare - hitMidShare);
  return Math.min(hitMax, own + Math.max(0, accuracy) * SPECIAL.accuracyHit);
}

/** Chance (%) that a blow of `att` misses: the hero's own hit chance first, then `def` dodges. */
export function missChance(att: Fighter, def: Fighter) {
  const base = clamp(COMBAT.missBase + root(def.agility) - root(att.agility), COMBAT.missMin, COMBAT.missMax);
  const dodge = Math.max(0, base - (att.accuracy ?? 0) * SPECIAL.accuracyMiss);
  if (att.hit === undefined) return dodge;
  return 100 - (att.hit * (100 - dodge)) / 100;
}

/** Chance (%) of a critical hit. */
export function critChance(att: Fighter, def: Fighter) {
  const extra = (att.critBonus ?? 0) + (att.accuracy ?? 0) * SPECIAL.accuracyCrit;
  return clamp(COMBAT.critBase + root(att.strength) - root(def.strength) + extra, 0, COMBAT.critMax + extra);
}

/** Does the defender's block stop this blow? Rolls only when there is a block. */
export function blocks(def: Fighter, rng: Rng) {
  const b = Math.min(SPECIAL.blockMax, def.block ?? 0);
  return b > 0 && rng.chance(b);
}

/** Damage thrown back at the attacker by the defender's reflect. */
export const reflected = (def: Fighter, damage: number) => Math.floor((damage * Math.min(SPECIAL.reflectMax, def.reflect ?? 0)) / 100);

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const root = (v: number) => Math.sqrt(Math.max(0, v));

export function isMonsterKey(value: unknown): value is MonsterKey {
  return typeof value === "string" && Object.hasOwn(MONSTERS, value);
}

export type Strike = { result: "miss" | "block" | "hit" | "crit"; damage: number };

/**
 * One blow. The attack is a random number between strength and attack,
 * the defense a random number between agility and defense. Damage is
 * attack² / (attack + defense), so it never drops to zero.
 */
export function strike(att: Fighter, def: Fighter, rng: Rng): Strike {
  if (rng.chance(missChance(att, def))) return { result: "miss", damage: 0 };

  const a = rng.int(Math.min(att.strength, att.attack), Math.max(att.strength, att.attack));
  const d = rng.int(Math.min(def.agility, def.defense), Math.max(def.agility, def.defense));
  let damage = Math.max(1, Math.round((a * a) / Math.max(1, a + d)));
  if (def.hide !== undefined) damage = Math.max(1, Math.round((damage * def.hide) / 100));

  if (rng.chance(critChance(att, def))) {
    damage = Math.round(damage * COMBAT.critMultiplier);
    return { result: "crit", damage };
  }
  return { result: "hit", damage };
}

function describe(who: "you" | "monster", name: string, s: Strike) {
  if (who === "you") {
    if (s.result === "miss") return `You miss the ${name}.`;
    if (s.result === "crit") return `Critical hit! You deal ${s.damage} damage.`;
    return `You hit the ${name} for ${s.damage}.`;
  }
  if (s.result === "miss") return `The ${name} misses you.`;
  if (s.result === "block") return `You block the ${name}'s blow.`;
  if (s.result === "crit") return `The ${name} lands a critical hit: ${s.damage} damage!`;
  return `The ${name} hits you for ${s.damage}.`;
}

/** A monster's blow, never more than maxBlowShare% of your maximum health. */
function cappedBlow(m: MonsterDef, player: Fighter & { maxHp?: number }, rng: Rng): Strike {
  const s = strike(m, player, rng);
  if (s.result !== "miss" && blocks(player, rng)) return { result: "block", damage: 0 };
  if (!player.maxHp) return s;
  const cap = Math.max(1, Math.floor((player.maxHp * COMBAT.maxBlowShare) / 100));
  return { ...s, damage: Math.min(s.damage, cap) };
}

export type RoundResult = {
  log: string[];
  playerHp: number;
  monsterHp: number;
  outcome: "continue" | "won" | "lost";
  /** A sleep spell took hold. */
  slept?: boolean;
  /** A mastery trial foe struck (it counts its blows). */
  struck?: boolean;
};

/** A pet's blow: capped at a share of its owner's attack. */
export function petStrike(pet: MonsterKey, ownerAttack: number, target: Fighter, rng: Rng): Strike {
  const s = strike(MONSTERS[pet], target, rng);
  const share = isCompanion(pet) ? COMPANION.damageShare : TAMING.maxDamageShare;
  const cap = Math.max(1, Math.floor((ownerAttack * share) / 100));
  return { ...s, damage: Math.min(s.damage, cap) };
}

/** A summoned creature: it strikes with a share (%) of its master's attack. */
export type Helper = { name: string; share: number };

/** You strike first (then your pet and summoned creature, if any); if the monster survives, it strikes back. */
export function attackRound(
  player: Fighter & { hp: number; maxHp?: number; poison?: number; asleep?: boolean; trialBlows?: number },
  monsterKey: MonsterKey,
  monsterHp: number,
  rng: Rng,
  pet: MonsterKey | null = null,
  helper: Helper | null = null,
): RoundResult {
  const m = MONSTERS[monsterKey];
  const log: string[] = [];

  const mine = strike(player, m, rng);
  log.push(describe("you", m.name, mine));
  let left = Math.max(0, monsterHp - mine.damage);
  const burn = mine.result === "miss" ? 0 : poisonDamage(player.poison ?? 0, rng);
  if (burn > 0 && left > 0) {
    log.push(`Poison burns the ${m.name} for ${burn}.`);
    left = Math.max(0, left - burn);
  }
  if (left > 0 && pet) {
    const bite = petStrike(pet, player.attack, m, rng);
    const petName = MONSTERS[pet].name;
    log.push(bite.result === "miss" ? `Your ${petName} misses.` : `Your ${petName} hits the ${m.name} for ${bite.damage}.`);
    left = Math.max(0, left - bite.damage);
  }
  if (left > 0 && helper) {
    const k = helper.share / 100;
    const hit = strike({ ...player, attack: Math.round(player.attack * k), strength: Math.round(player.strength * k), hit: undefined }, m, rng);
    log.push(hit.result === "miss" ? `Your ${helper.name} misses.` : `Your ${helper.name} hits the ${m.name} for ${hit.damage}.`);
    left = Math.max(0, left - hit.damage);
  }
  if (left === 0) {
    log.push(`The ${m.name} is defeated!`);
    return { log, playerHp: player.hp, monsterHp: 0, outcome: "won" };
  }

  return takeBlow(m, player, player.hp, left, log, rng);
}

/**
 * A mastery trial foe's blow: it goes by your health, not by stats, and no
 * block, reflect, mirror or Last Stand helps. Its first blow takes most of
 * your health but leaves you standing; the next one (or a critical first
 * blow as you step in) kills.
 */
export function trialBlow(name: string, hp: number, maxHp: number, blows: number, rng: Rng, crit = false) {
  const kill = crit || blows >= 1;
  const share = rng.int(TRIAL.blowShare[0], TRIAL.blowShare[1]);
  const damage = kill ? hp : Math.max(1, Math.min(hp - 1, Math.round((maxHp * share) / 100)));
  const playerHp = Math.max(0, hp - damage);
  const log = [kill ? `The ${name} lands a critical hit: ${damage} damage!` : `The ${name} hits you for ${damage}.`];
  if (playerHp === 0) log.push("You fall...");
  return { log, playerHp, lost: playerHp === 0 };
}

/** The monster strikes back; your reflect may throw some of it back. */
function takeBlow(m: MonsterDef, player: Fighter & { maxHp?: number; asleep?: boolean; trialBlows?: number }, hpNow: number, left: number, log: string[], rng: Rng): RoundResult {
  if (m.trial) {
    const blow = trialBlow(m.name, hpNow, player.maxHp ?? hpNow, player.trialBlows ?? 0, rng);
    log.push(...blow.log);
    return { log, playerHp: blow.playerHp, monsterHp: left, outcome: blow.lost ? "lost" : "continue", struck: true };
  }
  if (player.asleep) {
    log.push(`The ${m.name} sleeps.`);
    return { log, playerHp: hpNow, monsterHp: left, outcome: "continue" };
  }
  const theirs = cappedBlow(m, player, rng);
  log.push(describe("monster", m.name, theirs));
  const hp = Math.max(0, hpNow - theirs.damage);
  if (hp === 0) {
    log.push("You fall...");
    return { log, playerHp: 0, monsterHp: left, outcome: "lost" };
  }
  const back = Math.min(left, reflected(player, theirs.damage));
  if (back > 0) {
    left -= back;
    log.push(`Your gear throws ${back} damage back at the ${m.name}.`);
    if (left === 0) {
      log.push(`The ${m.name} is defeated!`);
      return { log, playerHp: hp, monsterHp: 0, outcome: "won" };
    }
  }
  return { log, playerHp: hp, monsterHp: left, outcome: "continue" };
}

/** Try to run away. If it fails, the monster gets a free blow. */
export function fleeRound(
  player: Fighter & { hp: number; maxHp?: number; asleep?: boolean },
  monsterKey: MonsterKey,
  rng: Rng,
): { log: string[]; playerHp: number; escaped: boolean; lost: boolean } {
  const m = MONSTERS[monsterKey];
  if (player.asleep) return { log: [`You slip away from the sleeping ${m.name}.`], playerHp: player.hp, escaped: true, lost: false };
  const chance = clamp(COMBAT.fleeBase + (player.agility - m.agility) * 2, COMBAT.fleeMin, COMBAT.fleeMax);
  if (rng.chance(chance)) {
    return { log: [`You run away from the ${m.name}.`], playerHp: player.hp, escaped: true, lost: false };
  }
  const theirs = cappedBlow(m, player, rng);
  const hp = Math.max(0, player.hp - theirs.damage);
  const log = [`You try to run, but the ${m.name} blocks your way.`, describe("monster", m.name, theirs)];
  if (hp === 0) log.push("You fall...");
  return { log, playerHp: hp, escaped: false, lost: hp === 0 };
}

/** Gold dropped by a defeated monster. */
export function rollLoot(monsterKey: MonsterKey, rng: Rng) {
  const [min, max] = MONSTERS[monsterKey].gold;
  return rng.int(min, max);
}

/** Things a defeated monster drops (each drop is rolled separately). */
export function rollDrops(monsterKey: MonsterKey, rng: Rng, ripper = 0): ItemKey[] {
  const drops = (MONSTERS[monsterKey] as MonsterDef).drops ?? [];
  const k = 1 + (Math.max(0, ripper) * SPECIAL.ripperPercent) / 100;
  return drops.filter((d) => rng.chance(Math.min(100, Math.round(d.chance * k)))).map((d) => d.item);
}

export type WildFind = { item: ItemKey } | { gear: { kind: GearKind; name: string; power: number; level: number; durability: number; bonus?: Bonus } };

/** Maybe a random find from a wild monster: anything at most its level, more often with Ripper. */
export function rollWildLoot(monsterLevel: number, rng: Rng, ripper = 0): WildFind | null {
  if (!rng.chance(lootChance(ripper))) return null;
  const roll = rng.int(1, LOOT.gearWeight + LOOT.artifactWeight);
  if (roll <= LOOT.gearWeight) {
    const kind = GEAR_KINDS[rng.int(0, GEAR_KINDS.length - 1)];
    const lvl = rng.int(1, Math.max(1, monsterLevel));
    // Found gear is weaker than made gear of its level (power = level × 5) and cannot be upgraded.
    const power = lvl * LOOT.gearPowerPerLevel;
    return { gear: { kind, name: gearName(kind, power), power, level: lvl, durability: gearDurability(power) } };
  }
  // Any monster may drop any of them; only the level counts.
  const list = LOOT_ARTIFACTS.filter((k) => itemLevel(k) <= monsterLevel);
  // Rare named gear (Gnome's Pickaxe...) is one more thing on the same list.
  const rare = Object.values(RARE_GEAR).filter((g) => g.level <= monsterLevel);
  if (list.length + rare.length === 0) return null;
  const pick = rng.int(0, list.length + rare.length - 1);
  if (pick >= list.length) {
    const g = rare[pick - list.length];
    return { gear: { kind: g.kind, name: g.name, power: g.power, level: g.level, durability: g.durability, bonus: { ...g.bonus } } };
  }
  return { item: list[pick] };
}

/** Maybe an artifact, gem or rune from a city street animal: √Ripper % and 40% more, never gear, at most its level. */
export function rollCityLoot(monsterLevel: number, rng: Rng, ripper = 0): ItemKey | null {
  if (!rng.chance(cityLootChance(ripper))) return null;
  const list = LOOT_ARTIFACTS.filter((k) => itemLevel(k) <= monsterLevel);
  return list.length ? list[rng.int(0, list.length - 1)] : null;
}

/** Maybe a scroll from a wild monster of this level: one whose spell is at most a few levels above it. */
export function rollScroll(monsterLevel: number, rng: Rng, ripper = 0): ItemKey | null {
  const k = 1 + (Math.max(0, ripper) * SPECIAL.ripperPercent) / 100;
  if (!rng.chance(Math.min(100, Math.round(SPELL_RULES.scrollChance * k)))) return null;
  const fit = SCROLL_SPELLS.filter((key) => SPELLS[key].level <= monsterLevel + SPELL_RULES.scrollLevelGap);
  if (fit.length === 0) return null;
  return scrollItem(fit[rng.int(0, fit.length - 1)]) as ItemKey;
}

/** Maybe a monster jumps at you on this tile outside the walls. */
/** Maybe a monster jumps at you on world tile (x, y). */
/** `back`: the hero returns to the tile they just left, so monsters are rarer there. */
export function rollEncounter(x: number, y: number, rng: Rng, back = false, hunting = HUNTING.startSkill): MonsterKey | null {
  if (worldTile(x, y).safe) return null;
  const distance = Math.max(Math.abs(x), Math.abs(y));
  const zone = WILD_ZONES.find((z) => distance <= z.upTo) ?? WILD_ZONES[WILD_ZONES.length - 1];
  const chance = encounterChance(hunting);
  if (!rng.chance(back ? (chance * COMBAT.backtrackChance) / 100 : chance)) return null;
  // Far out, now and then a rare companion shows itself instead.
  const rare = Object.keys(COMPANION.from).filter((k) => distance >= COMPANION.from[k]) as MonsterKey[];
  if (rare.length > 0 && rng.chance(COMPANION.appearChance)) return rare[rng.int(0, rare.length - 1)];
  return zone.monsters[rng.int(0, zone.monsters.length - 1)];
}

/**
 * Death: the experience earned inside the current level burns, the level
 * stays. You wake up in the Town Square with a quarter of your health.
 */
export function deathPenalty(c: { level: number; xp: number; maxHp: number }) {
  // Heroes who levelled on the old, easier curve may have less than the floor: they lose nothing.
  const floor = Math.min(c.xp, totalXpForLevel(c.level));
  return {
    xp: floor,
    xpLost: c.xp - floor,
    hp: Math.max(1, Math.ceil(c.maxHp * COMBAT.reviveHealthShare)),
    x: 0,
    y: 0,
  };
}

/** For the attack calculator: what one blow of `att` against `def` can do. */
export function blowOdds(att: Fighter, def: Fighter) {
  const lowA = Math.min(att.strength, att.attack);
  const highA = Math.max(att.strength, att.attack);
  const lowD = Math.min(def.agility, def.defense);
  const highD = Math.max(def.agility, def.defense);
  const dmg = (a: number, d: number) => Math.max(1, Math.round((a * a) / Math.max(1, a + d)));
  return {
    miss: Math.round(missChance(att, def)),
    crit: Math.round(critChance(att, def)),
    min: dmg(lowA, highD),
    max: dmg(highA, lowD),
    critMax: Math.round(dmg(highA, lowD) * COMBAT.critMultiplier),
  };
}

/** The monster's free blow while you do something else (drink an elixir). */
export function monsterBlow(player: Fighter & { hp: number; maxHp?: number; asleep?: boolean; trialBlows?: number }, monsterKey: MonsterKey, rng: Rng) {
  const m: MonsterDef = MONSTERS[monsterKey];
  if (m.trial) return { ...trialBlow(m.name, player.hp, player.maxHp ?? player.hp, player.trialBlows ?? 0, rng), struck: true };
  if (player.asleep) return { log: [`The ${m.name} sleeps.`], playerHp: player.hp, lost: false };
  const theirs = strike(m, player, rng);
  const hp = Math.max(0, player.hp - theirs.damage);
  const log = [describe("monster", m.name, theirs)];
  if (hp === 0) log.push("You fall...");
  return { log, playerHp: hp, lost: hp === 0 };
}

/**
 * A spell or a battle strike instead of a normal blow. `power` is the
 * hero's spell power (×). Heals can be cast outside a fight (no monster).
 */
export function castRound(
  player: Fighter & { hp: number; maxHp: number; poison?: number; asleep?: boolean; trialBlows?: number },
  spell: SpellDef,
  power: number,
  monsterKey: MonsterKey,
  monsterHp: number,
  rng: Rng,
  pet: MonsterKey | null = null,
  helper: Helper | null = null,
): RoundResult {
  if (spell.kind === "strike") {
    const k = 1 + spell.power / 100;
    const r = attackRound({ ...player, attack: Math.round(player.attack * k), strength: Math.round(player.strength * k) }, monsterKey, monsterHp, rng, pet, helper);
    const log = [`${spell.name}!`, ...r.log];
    if (spell.leech && r.outcome !== "lost") {
      const back = Math.min(player.maxHp - r.playerHp, Math.floor(((monsterHp - r.monsterHp) * spell.leech) / 100));
      if (back > 0) {
        log.push(`You drink ${back} health from the blow.`);
        return { ...r, playerHp: r.playerHp + back, log };
      }
    }
    return { ...r, log };
  }
  const m = MONSTERS[monsterKey];
  const log: string[] = [];
  let hp = player.hp;
  let left = monsterHp;
  let stunned = false;
  const roll = (base: number) => Math.max(1, Math.round(base * power * (rng.int(100 - SPELL_RULES.spread, 100 + SPELL_RULES.spread) / 100)));

  if (spell.kind === "heal") {
    const amount = Math.min(player.maxHp - hp, roll(spell.power));
    hp += amount;
    log.push(`${spell.name}: you heal ${amount} health.`);
  } else if (spell.kind === "laststand") {
    log.push(`${spell.name}! For ${spell.power} turns you will not fall.`);
  } else if (spell.kind === "mirror") {
    log.push(`${spell.name}: a shimmering wall rises around you for ${spell.power} turns.`);
  } else if (spell.kind === "aura") {
    log.push(`${spell.name}: the aura is with you for ${spell.minutes} min.`);
  } else if (spell.kind === "form") {
    const amount = Math.min(player.maxHp - hp, Math.round((player.maxHp * spell.power) / 100));
    hp += amount;
    log.push(`${spell.name}: you heal ${amount} health, attack +${spell.formAttack}% until the fight ends.`);
  } else if (spell.kind === "summon") {
    log.push(`${spell.name}: a ${spell.creature} fights beside you for ${spell.power} rounds.`);
  } else if (spell.kind === "stun") {
    // A trial foe never falls asleep.
    stunned = rng.chance(spell.power) && !(m as MonsterDef).trial;
    log.push(stunned ? `${spell.name}: the ${m.name} falls asleep!` : `${spell.name}: the ${m.name} shakes it off.`);
  } else {
    const full = roll(spell.power);
    const hide = (m as MonsterDef).hide;
    const dmg = hide !== undefined ? Math.max(1, Math.round((full * hide) / 100)) : full;
    left = Math.max(0, left - dmg);
    if (spell.kind === "drain") {
      const back = Math.min(player.maxHp - hp, Math.floor((dmg * SPELL_RULES.drainShare) / 100));
      hp += back;
      log.push(`${spell.name} hits the ${m.name} for ${dmg} and gives you ${back} health.`);
    } else log.push(`${spell.name} hits the ${m.name} for ${dmg}.`);
  }
  if (left === 0) {
    log.push(`The ${m.name} is defeated!`);
    return { log, playerHp: hp, monsterHp: 0, outcome: "won" };
  }
  if (stunned) return { log, playerHp: hp, monsterHp: left, outcome: "continue", slept: true };
  return takeBlow(m, player, hp, left, log, rng);
}

/** Turns left of Last Stand and Mirror in a monster fight. */
export type Guards = { lastStand: number; mirror: number };

/** Applies Last Stand and Mirror to a finished round, then counts them down. */
export function guardRound(r: RoundResult, hpBefore: number, g: Guards, monsterName: string): { round: RoundResult; guards: Guards } {
  const log = [...r.log];
  let { playerHp, monsterHp, outcome } = r;
  if (g.mirror > 0 && outcome !== "won") {
    const back = Math.floor((Math.max(0, hpBefore - playerHp) * SPELL_RULES.mirrorMonster) / 100);
    if (back > 0) {
      monsterHp = Math.max(0, monsterHp - back);
      log.push(`The mirror throws ${back} damage back at the ${monsterName}.`);
      if (monsterHp === 0 && outcome === "continue") {
        outcome = "won";
        log.push(`The ${monsterName} is defeated!`);
      }
    }
  }
  if (g.lastStand > 0 && outcome === "lost") {
    playerHp = 1;
    outcome = "continue";
    const i = log.lastIndexOf("You fall...");
    if (i >= 0) log.splice(i, 1);
    log.push("Last Stand: you refuse to fall! 1 health left.");
  }
  return {
    round: { log, playerHp, monsterHp, outcome },
    guards: { lastStand: Math.max(0, g.lastStand - 1), mirror: Math.max(0, g.mirror - 1) },
  };
}
