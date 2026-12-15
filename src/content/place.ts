// A place's feed and fights between heroes in the wilds.


export const PLACE = {
  /** The feed shows what happened here in the last minutes. */
  feedMinutes: 30,
  feedShown: 20,
  /** Old events are swept after this many hours. */
  keepHours: 3,
  sayLength: 200,
  sayCooldownSeconds: 3,
} as const;

export const PVP = {
  /** Seconds between two attacks of one hero. */
  cooldownSeconds: 10,
  /** The loser wakes up in the capital and may not leave a city for this many minutes. */
  cityLockMinutes: 5,
  /** Damage above this share (%) of the foe's full health is cut to a quarter, so one blow rarely ends a fight. */
  softCapShare: 30,
  /** Battle spells land within ± this % of their power. */
  spellSpread: 20,
  /** Chance (%) that a battle spell lands as a critical; crits deal COMBAT.critMultiplier. */
  spellCritChance: 10,
} as const;

/** Damage over the soft cap counts only a quarter. */
export function pvpSoftCap(damage: number, foeMaxHp: number) {
  const cap = Math.max(1, Math.floor((foeMaxHp * PVP.softCapShare) / 100));
  return damage <= cap ? damage : cap + Math.floor((damage - cap) / 4);
}

/** Spells a hero may use on another hero in the wilds: battle strikes, attack and drain spells. */
export const pvpSpell = (sp: { kind: string }) => sp.kind === "strike" || sp.kind === "damage" || sp.kind === "drain" || sp.kind === "dream";

type Spot = { inCity: boolean; city: string; x: number; y: number; insideMine: string | null };

/** Where an event happens: a world tile, the inside of a mine or a city street. */
export function placeKey(c: Spot) {
  if (c.inCity) return `c:${c.city}:${c.x}:${c.y}`;
  return `${c.insideMine ? "m" : "w"}:${c.x}:${c.y}`;
}

/** Why this hero may not attack now (or null if they may). Anyone may attack anyone outside cities. */
export function pvpRefusal(me: { lastPvpAt: Date | null }, safe: boolean, now: Date): string | null {
  if (safe) return "Heroes do not fight here. Go out into the wilds.";
  if (me.lastPvpAt && now.getTime() - me.lastPvpAt.getTime() < PVP.cooldownSeconds * 1000) {
    const s = Math.ceil((me.lastPvpAt.getTime() + PVP.cooldownSeconds * 1000 - now.getTime()) / 1000);
    return `Catch your breath first: ${s} s.`;
  }
  return null;
}

/** Seconds until a beaten hero may leave the city again (0 if free). */
export const cityLockLeft = (until: Date | null, now: Date) => (until && until > now ? Math.ceil((until.getTime() - now.getTime()) / 1000) : 0);
