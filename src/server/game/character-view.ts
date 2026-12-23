import { bagSize, takesPlace } from "@/content/bag";
import { PVP, cityLockLeft } from "@/content/place";
import { ARENA, DUEL, TOURNAMENT, nextTournament } from "@/content/arena";
import { setBonus } from "./sets";
import { boughtToday } from "./shop-rules";
import { guildDay } from "@/content/guild";
import { SPELLS, SPELL_RULES, auraText, hpCeiling, isSpellKey, knownSpells, manaFactor, type SpellDef } from "@/content/spells";
import { classBonus, classTitle, healFactor, tameFactor, type ClassKey, type MasteryKey } from "@/content/classes";
import type { ActiveTask } from "./guild";
import "server-only";
import type { BankItem, Character, Elixir, Fight, Gear, InventoryItem, TreasureMap } from "@/generated/prisma/client";
import { elixirName, elixirPrice } from "./alchemy";
import { gearBonus, heroSpellPower, recipeOf, uniqueBonus } from "./smithing";
import { activePet, canTame, tameChance } from "./taming";
import { ITEMS, isItemKey, type ItemDef } from "@/content/items";
import { currentTask, TUTORIAL } from "@/content/tutorial";
import type { SkillKey } from "@/content/gathering";
import { COMBAT, MONSTERS } from "@/content/monsters";
import { isMonsterKey } from "./combat";
import { auraNow, castPoison, summonOf } from "./auras";
import { totalXpForLevel, MAX_LEVEL } from "./leveling";
import { regenNow, regenSecondsToNext, regenSettle, regenSettleTwoPaces } from "./regen";
import { currentStamina, secondsToNextStamina, type Regrow } from "./world";

/** Seconds per health point without an aura: only the Wildborn line heals by itself (Infinity = never). */
const ownHpPeriod = (heroClass: string | null, mastery: string | null) => {
  const f = healFactor(heroClass, mastery);
  return f > 0 ? COMBAT.hpRegenSeconds / f : Infinity;
};

type HpHolder = Pick<Character, "hp" | "maxHp" | "hpUpdatedAt" | "heroClass" | "mastery"> & Partial<Pick<Character, "aura" | "auraUntil">>;

/**
 * Health right now and the moment to save with it. A Regeneration aura heals
 * everyone (N / regen seconds a point, the Wildborn line from its own pace) until
 * it runs out; after that only the Wildborn line heals. Casting an aura saves
 * health first, so the aura never counts for time before it.
 */
export function hpSettle(c: HpHolder, now: Date) {
  // Health a form put above the maximum neither grows nor fades: it stays until it is knocked off.
  if (c.hp > c.maxHp) return { value: Math.min(c.hp, hpCeiling(c)), updatedAt: now };
  const own = ownHpPeriod(c.heroClass, c.mastery);
  const regen = c.aura && c.auraUntil && isSpellKey(c.aura) ? (SPELLS[c.aura] as SpellDef).aura?.regen : undefined;
  if (!regen || !c.auraUntil) return regenSettle(hpRegen(c), now, own);
  const withAura = (Number.isFinite(own) ? own : COMBAT.hpRegenSeconds) / regen;
  return regenSettleTwoPaces(hpRegen(c), now, withAura, c.auraUntil, own);
}

/** Health right now. */
export const hpNow = (c: HpHolder, now: Date) => hpSettle(c, now).value;

/** Seconds until the next health point (0 if full or not healing now). */
function secondsToNextHp(c: HpHolder, now: Date) {
  const aura = auraNow({ aura: c.aura ?? null, auraUntil: c.auraUntil ?? null }, now)?.regen;
  const own = ownHpPeriod(c.heroClass, c.mastery);
  const pace = aura ? (Number.isFinite(own) ? own : COMBAT.hpRegenSeconds) / aura : own;
  const s = hpSettle(c, now);
  return regenSecondsToNext({ value: s.value, max: c.maxHp, updatedAt: s.updatedAt }, now, pace);
}

/** Seconds per mana point: only the Gravecaller line gets it back by itself (Infinity = never). */
export const manaPeriod = (c: Pick<Character, "heroClass" | "mastery">) => {
  const f = manaFactor(c.heroClass, c.mastery);
  return f > 0 ? SPELL_RULES.manaRegenSeconds / f : Infinity;
};
export const manaRegen = (c: Pick<Character, "mana" | "maxMana" | "manaUpdatedAt">) => ({ value: c.mana, max: c.maxMana, updatedAt: c.manaUpdatedAt });

export const hpRegen = (c: Pick<Character, "hp" | "maxHp" | "hpUpdatedAt">) => ({
  value: c.hp,
  max: c.maxHp,
  updatedAt: c.hpUpdatedAt,
});

/** Fields needed to show another hero's health and mana right now. */
export const VITALS_SELECT = { hp: true, maxHp: true, hpUpdatedAt: true, heroClass: true, mastery: true, aura: true, auraUntil: true, mana: true, maxMana: true, manaUpdatedAt: true } as const;
export type Nearby = { id: string; name: string; level: number; hp: number; maxHp: number; mana: number; maxMana: number };
export function nearbyView(
  r: { id: string; name: string; level: number } & Pick<Character, "hp" | "maxHp" | "hpUpdatedAt" | "heroClass" | "mastery" | "aura" | "auraUntil" | "mana" | "maxMana" | "manaUpdatedAt">,
  now: Date,
): Nearby {
  return { id: r.id, name: r.name, level: r.level, hp: hpNow(r, now), maxHp: r.maxHp, mana: regenNow(manaRegen(r), now, manaPeriod(r)), maxMana: r.maxMana };
}

/** The mine on the character's tile: what you can dig and how much is left. */
export type MineInfo = { key: string; action: string; skill: SkillKey; stock: number; max: number; note?: string };

function petView(pet: string | null, until: Date | null, now: Date, skill: number) {
  const key = activePet(pet, until, now);
  if (!key || !until) return null;
  const m = MONSTERS[key];
  return { name: m.name, level: m.level, minutesLeft: Math.ceil((until.getTime() - now.getTime()) / 60_000), skill };
}

function tutorialView(step: number) {
  const task = currentTask(step);
  return task ? { number: step + 1, total: TUTORIAL.length, title: task.title, hint: task.hint, reward: task.reward.gold } : null;
}

type Street = {
  animals: { slot: number; key: string; name: string; level: number; hp: number }[];
  /** Seconds until the next killed animal comes back (null if none is away). */
  nextInSeconds: number | null;
};

function fightView(f: Fight, taming: number) {
  if (!isMonsterKey(f.monster)) return null;
  const m = MONSTERS[f.monster];
  return {
    monster: f.monster,
    name: m.name,
    description: m.description,
    level: m.level,
    hp: f.monsterHp,
    maxHp: f.monsterMaxHp ?? m.hp,
    attack: [m.strength, m.attack] as const,
    defense: [Math.min(m.agility, m.defense), Math.max(m.agility, m.defense)] as const,
    xp: m.xp,
    /** A street animal (city fight), not a wild monster. */
    street: f.slot !== null,
    tameChance: canTame(f.monster) ? tameChance(taming, f.monster) : null,
    /** A mastery trial: shown like any monster, but there is no running away. */
    trial: f.trial !== null,
    /** A summoned creature with its rounds left. */
    summon: summonOf(f) ? { name: summonOf(f)!.name, turns: f.summonTurns } : null,
  };
}

/** What the browser is allowed to see about the player's own character. */
export function characterView(
  c: Character & {
    fight?: Fight | null;
    items?: InventoryItem[];
    gear?: Gear[];
    bankGear?: Gear[];
    bank?: BankItem[];
    elixirs?: Elixir[];
    bankElixirs?: Elixir[];
    treasureMaps?: TreasureMap[];
    treasureMapForSale?: boolean;
  },
  now = new Date(),
  street: Street = { animals: [], nextInSeconds: null },
  mine: MineInfo | null = null,
  nearby: Nearby[] = [],
  unreadMail = 0,
  regrow: Regrow = { herbs: 0, wood: 0, felled: [] },
  clanRequests = 0,
  forumPosts: { at: number; topicId: string; section: string }[] = [],
  clanTalk: number[] = [],
  tavernReplies: number[] = [],
) {
  const atMax = c.level >= MAX_LEVEL;
  return {
    /** Seconds until the herbs / the tree on this tile grow back (0 = ready), and the felled trees on the small map. */
    regrow,
    /** Places taken in the bag and its size (every piece of every thing + gear not worn and not on the market). */
    bag: {
      used: (c.items ?? []).reduce((n, i) => n + (takesPlace(i.item) ? Math.max(0, i.quantity) : 0), 0) + (c.gear ?? []).filter((g) => !g.equipped && !g.listed).length,
      size: bagSize(c),
    },
    name: c.name,
    alignment: c.alignment,
    level: c.level,
    xp: c.xp,
    // Heroes from the old, easier curve can be below their level's floor: they start the bar at 0.
    xpIntoLevel: Math.max(0, Math.min(c.xp, atMax ? c.xp : totalXpForLevel(c.level + 1)) - totalXpForLevel(c.level)),
    xpForNextLevel: atMax ? 0 : totalXpForLevel(c.level + 1) - Math.min(c.xp, totalXpForLevel(c.level)),
    statPoints: c.statPoints,
    hp: hpNow(c, now),
    maxHp: c.maxHp,
    secondsToNextHp: secondsToNextHp(c, now),
    mana: regenNow(manaRegen(c), now, manaPeriod(c)),
    secondsToNextMana: regenSecondsToNext(manaRegen(c), now, manaPeriod(c)),
    spells: knownSpells(c),
    /** The open Door (null when none). */
    door: c.doorX !== null && c.doorY !== null ? { x: c.doorX, y: c.doorY, inCity: c.doorInCity ?? false, city: c.doorCity ?? c.city } : null,
    scrolls: c.scrolls,
    spellPower: Math.round(heroSpellPower(c, auraNow(c, now)?.magic ?? 0) * 10) / 10,
    /** The aura working on the hero now, with whole minutes left. */
    // The Town Crier calls out a tournament that starts soon.
    tournamentIn: (() => {
      if (c.level < DUEL.minLevel) return null;
      const minutes = Math.ceil((nextTournament(now).getTime() - now.getTime()) / 60_000);
      return minutes <= TOURNAMENT.announceMinutes ? minutes : null;
    })(),
    aura:
      auraNow(c, now) && isSpellKey(c.aura) && c.auraUntil
        ? { name: SPELLS[c.aura].name, text: auraText(auraNow(c, now)!), minutesLeft: Math.max(1, Math.ceil((c.auraUntil.getTime() - now.getTime()) / 60_000)) }
        : null,
    maxMana: c.maxMana,
    stamina: currentStamina(c, now),
    maxStamina: c.maxStamina,
    secondsToNextStamina: secondsToNextStamina(c, now),
    strength: c.strength,
    agility: c.agility,
    attack: c.attack,
    defense: c.defense,
    knowledge: c.knowledge,
    energy: c.energy,
    gold: c.gold,
    inCity: c.inCity,
    insideMine: c.insideMine,
    /** Your cell on the Proving Grounds field, or null when you are not inside it. */
    ring:
      c.ringX != null && c.ringY != null && !c.inCity && !c.insideMine && c.x === ARENA.x && c.y === ARENA.y
        ? { x: c.ringX, y: c.ringY }
        : null,
    quests: c.quests,
    sets: setBonus(c.gear ?? [], c.heroClass).active,
    shopBought: boughtToday(c.shopBought, guildDay(now)),
    heroClass: c.heroClass as ClassKey | null,
    avatar: c.avatar,
    mastery: c.mastery as MasteryKey | null,
    trialPassed: c.trialPassed as MasteryKey | null,
    classTitle: classTitle(c.heroClass, c.mastery),
    classBonus: classBonus(c.heroClass, c.mastery),
    guildTask: c.guildTask as ActiveTask | null,
    guildDone: c.guildDone,
    x: c.x,
    y: c.y,
    fight: c.fight ? fightView(c.fight, c.taming * tameFactor(c.mastery)) : null,
    street,
    mine,
    /** Other players active on the same tile (or in the same mine) lately. */
    nearby,
    cityLock: cityLockLeft(c.cityLockUntil, now),
    pvpWait: c.lastPvpAt ? Math.max(0, Math.ceil((c.lastPvpAt.getTime() + PVP.cooldownSeconds * 1000 - now.getTime()) / 1000)) : 0,
    unreadMail,
    /** Latest forum posts by others, newest first (only for the forum watcher). */
    forumPosts,
    /** When clanmates answered this hero in the clan chat lately, newest first (empty without a clan). */
    clanTalk,
    inClan: c.clanId !== null,
    /** When others answered this hero in the tavern chat lately, newest first. */
    tavernReplies,
    /** Heroes asking to join your clan (only for its leader and deputies). */
    clanRequests,
    skills: {
      prospecting: c.prospecting,
      mining: c.mining,
      delving: c.delving,
      herbalism: c.herbalism,
      woodcutting: c.woodcutting,
      fishing: c.fishing,
      alchemy: c.alchemy,
      tailoring: c.tailoring,
      carpentry: c.carpentry,
      jewelcraft: c.jewelcraft,
      enchanting: c.enchanting,
      smithing: c.smithing,
      trading: c.trading,
      taming: c.taming,
      hunting: c.hunting,
      ripper: c.ripper,
      treasure: c.treasure,
    },
    bankGold: c.bankGold,
    tutorial: tutorialView(c.tutorialStep),
    city: c.city,
    travelMaps: c.travelMaps,
    /** Treasure maps this hero holds: where the cross is and until when. */
    treasureMaps: (c.treasureMaps ?? []).map((m) => ({ id: m.id, city: m.city, x: m.x, y: m.y, expiresAt: m.expiresAt.toISOString() })),
    /** In a city: the cartographer has this city's treasure map for sale now. */
    treasureMapForSale: c.treasureMapForSale ?? false,
    hiddenUi: c.hiddenUi,
    buffs: { attack: c.buffAttack, defense: c.buffDefense },
    elixirs: (c.elixirs ?? [])
      .filter((e) => e.quantity > 0)
      .map(elixirView)
      .sort((a, b) => a.name.localeCompare(b.name)),
    /** Elixirs and poison vials kept in the bank vault. */
    bankElixirs: (c.bankElixirs ?? [])
      .filter((e) => e.quantity > 0)
      .map(elixirView)
      .sort((a, b) => a.name.localeCompare(b.name)),
    pet: petView(c.pet, c.petUntil, now, c.taming),
    bankItems: (c.bank ?? [])
      .filter((i) => i.quantity > 0 && isItemKey(i.item))
      .map((i) => {
        const def: ItemDef = ITEMS[i.item as keyof typeof ITEMS];
        return { key: i.item, name: def.name, description: def.description, quantity: i.quantity, price: def.price };
      })
      .sort((a, b) => a.name.localeCompare(b.name)),
    gearBonus: gearBonus(c.gear ?? [], (c.items ?? []).find((i) => i.item === "arrow")?.quantity ?? 0, c),
    worn: { art1: c.art1, art2: c.art2, art3: c.art3 },
    lifeBonus: c.lifeBonus,
    manaBonus: c.manaBonus,
    staminaBonus: c.staminaBonus,
    gear: castPoison(c, c.gear ?? [], now)
      .map((g) => gearView(g))
      .sort((a, b) => Number(b.equipped) - Number(a.equipped) || b.power - a.power),
    /** Gear kept in the bank vault. */
    bankGear: (c.bankGear ?? []).map((g) => storedGearView(g)),
    digReadyAt: c.gatherReadyAt.toISOString(),
    secondsToDig: Math.max(0, Math.ceil((c.gatherReadyAt.getTime() - now.getTime()) / 1000)),
    items: (c.items ?? [])
      .filter((i) => i.quantity > 0 && isItemKey(i.item))
      .map((i) => {
        const def: ItemDef = ITEMS[i.item as keyof typeof ITEMS];
        return { key: i.item, name: def.name, description: def.description, quantity: i.quantity, group: def.group ?? "ingredient", price: def.price };
      })
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export type CharacterView = ReturnType<typeof characterView>;

/** Everything the browser may know about one piece of gear: carried, worn, or kept in a vault or a chest. */
export function gearView(g: Gear) {
  return {
    id: g.id,
    kind: g.kind,
    name: g.name,
    power: g.power,
    level: g.level,
    durability: g.durability,
    maxDurability: g.maxDurability,
    maker: g.maker,
    metals: g.metals,
    equipped: g.equipped,
    offhand: g.offhand,
    listed: g.listed,
    gems: g.gems.map((k) => ({ key: k, name: isItemKey(k) ? ITEMS[k].name : k })),
    gemmedBy: g.gemmedBy,
    signature: g.signature,
    title: g.title,
    signedBy: g.signedBy,
    grade: g.grade,
    /** Forged and sewn gear: what each upgrade takes again, and what it adds. */
    recipe: recipeOf(g.recipe),
    basePower: g.basePower,
    baseLevel: g.baseLevel,
    tempered: g.tempered,
    poison: g.poison,
    /** Extra bonuses of a one-of-a-kind piece (empty for ordinary gear). */
    bonus: uniqueBonus(g.bonus),
  };
}

/** Gear kept in a vault or a chest: the same card as in the bag. */
export const storedGearView = (g: Gear) => gearView(g);

/** An elixir or a poison vial with what it does (bag, vault, chest). */
export function elixirView(e: Elixir) {
  return { id: e.id, name: elixirName(e), quantity: e.quantity, price: elixirPrice(e), life: e.life, mana: e.mana, attack: e.attack, defense: e.defense, stamina: e.stamina, poison: e.poison };
}
