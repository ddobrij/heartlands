// A duel between two heroes, fought to the end in one go. Pure: randomness via rng.

import { DUEL } from "@/content/arena";
import { COMBAT, MONSTERS, type MonsterKey } from "@/content/monsters";
import { PVP, pvpSoftCap } from "@/content/place";
import { SPELLS, SPELL_RULES, type SpellDef, type SpellKey } from "@/content/spells";
import { blocks, reflected, strike, type Fighter, type Rng } from "./combat";
import { poisonDamage } from "./smithing";

export type Duelist = Fighter & { /** Drain heals this share (%) instead of the usual. */ drainShare?: number; /** A tamed pet fights at its owner's side. */ pet?: MonsterKey | null; /** Less damage from other heroes (%), see HEX_WARD. */ ward?: { spell: number; blow: number } | null; name: string; maxHp: number; maxMana: number; maxStamina: number; power: number; spells: SpellKey[]; poison?: number; /** Start with this much health instead of full (fights in the wilds). */ hp?: number };

/**
 * lastStand / mirror: the foe's actions they still cover.
 * Deep Sleep (once a duel): asleep skips turns; healing = heal fully next turn; waking = must wake the foe with a weapon blow.
 */
type State = { hp: number; mana: number; stamina: number; lastStand: number; mirror: number; dreamt?: boolean; asleep?: boolean; healing?: boolean; waking?: boolean };

/** Damage after the target's ward, if any. */
const warded = (foe: Duelist, kind: "spell" | "blow", n: number) =>
  foe.ward && n > 0 ? Math.max(1, Math.round((n * (100 - foe.ward[kind])) / 100)) : n;

const meleeGuess = (a: Fighter, d: Fighter) => {
  const at = (a.strength + a.attack) / 2;
  const df = (d.agility + d.defense) / 2;
  return (at * at) / Math.max(1, at + df);
};

/** The best move now: Last Stand when low, Mirror against a caster, else a blow, strike or attack spell. */
function choose(me: Duelist, s: State, foe: Duelist, fs: State): SpellDef | null {
  for (const k of me.spells) {
    const sp: SpellDef = SPELLS[k];
    if (sp.kind === "laststand" && s.lastStand === 0 && s.stamina >= sp.cost && s.hp * 100 < me.maxHp * 35) return sp;

    if (sp.kind === "mirror" && s.mirror === 0 && s.mana >= sp.cost) {
      const casts = foe.spells.some((f) => {
        const fsp: SpellDef = SPELLS[f];
        return (fsp.kind === "damage" || fsp.kind === "drain") && fs.mana >= fsp.cost && (fsp.pvp ?? fsp.power) * foe.power > meleeGuess(foe, me);
      });
      if (casts) return sp;
    }
  }
  const melee = meleeGuess(me, foe);
  let best: SpellDef | null = null;
  let value = melee;
  for (const k of me.spells) {
    const sp: SpellDef = SPELLS[k];
    let v = 0;
    if (sp.kind === "strike" && s.stamina >= sp.cost) v = melee * (1 + sp.power / 100) * (1 + (sp.leech ?? 0) / 200);
    if ((sp.kind === "damage" || sp.kind === "drain") && s.mana >= sp.cost) v = (sp.pvp ?? sp.power) * me.power;
    if (v > value) {
      value = v;
      best = sp;
    }
  }
  return best;
}

function blow(att: Duelist, def: Duelist, bonus: number, rng: Rng) {
  const k = 1 + bonus / 100;
  const hit = strike({ ...att, attack: Math.round(att.attack * k), strength: Math.round(att.strength * k) }, def, rng);
  const s = hit.result !== "miss" && blocks(def, rng) ? { result: "block" as const, damage: 0 } : hit;
  // As in the old game: no cap, attack against defense decides.
  const dmg = s.damage > 0 ? s.damage + poisonDamage(att.poison ?? 0) : 0;
  return { s, dmg };
}

/** The owner's pet strikes too: its own blow, never harder than its owner's usual blow on this foe. */
function petBlow(owner: Duelist, foe: Duelist, rng: Rng): { damage: number; line: string } | null {
  if (!owner.pet) return null;
  const pet = MONSTERS[owner.pet];
  const s = strike(pet, foe, rng);
  if (s.damage <= 0) return { damage: 0, line: `${owner.name}'s ${pet.name} misses.` };
  const damage = warded(foe, "blow", Math.min(s.damage, Math.max(1, Math.round(meleeGuess(owner, foe)))));
  return { damage, line: `${owner.name}'s ${pet.name} strikes: ${damage} damage.` };
}

/** Fight it out. Both start with full health, mana and stamina. */
export function duel(a: Duelist, b: Duelist, rng: Rng): { winner: 0 | 1; log: string[]; rounds: number; hpLeft: [number, number] } {
  const who = [a, b];
  const st: State[] = [
    { hp: a.hp ?? a.maxHp, mana: a.maxMana, stamina: a.maxStamina, lastStand: 0, mirror: 0 },
    { hp: b.hp ?? b.maxHp, mana: b.maxMana, stamina: b.maxStamina, lastStand: 0, mirror: 0 },
  ];
  const left = (): [number, number] => [Math.max(0, st[0].hp), Math.max(0, st[1].hp)];
  const log: string[] = [];
  let turn: 0 | 1 = b.agility > a.agility ? 1 : 0;
  log.push(`${who[turn].name} is quicker and strikes first.`);
  let rounds = 0;
  for (; rounds < DUEL.maxRounds * 2; rounds++) {
    const me = who[turn];
    const foe = who[1 - turn];
    const mine = st[turn];
    const theirs = st[1 - turn];
    const pass = () => {
      turn = (1 - turn) as 0 | 1;
    };
    if (mine.asleep) {
      log.push(`${me.name} sleeps.`);
      pass();
      continue;
    }
    if (mine.healing) {
      mine.healing = false;
      mine.waking = true;
      mine.hp = me.maxHp;
      log.push(`${me.name} heals fully while ${foe.name} sleeps.`);
      pass();
      continue;
    }
    // Deep Sleep: once a duel, below half health.
    const dream = !mine.dreamt && !mine.waking && mine.hp < me.maxHp / 2
      ? me.spells.map((k): SpellDef => SPELLS[k]).find((sp) => sp.kind === "dream" && mine.mana >= sp.cost)
      : undefined;
    if (dream) {
      mine.dreamt = true;
      mine.mana -= dream.cost;
      if (rng.chance(dream.power)) {
        theirs.asleep = true;
        mine.healing = true;
        log.push(`${me.name} casts ${dream.name}: ${foe.name} falls asleep!`);
      } else log.push(`${me.name} casts ${dream.name}, but ${foe.name} shakes it off.`);
      pass();
      continue;
    }
    const before = theirs.hp;
    // A sleeping foe is woken only by a weapon blow.
    const spell = mine.waking ? null : choose(me, mine, foe, theirs);
    if (spell?.kind === "laststand") {
      mine.stamina -= spell.cost;
      mine.lastStand = spell.power;
      log.push(`${me.name}: ${spell.name}! They will not fall for ${spell.power} turns.`);
    } else if (spell?.kind === "mirror") {
      mine.mana -= spell.cost;
      mine.mirror = spell.power;
      log.push(`${me.name} raises a Mirror.`);
    } else if (spell && spell.kind !== "strike") {
      mine.mana -= spell.cost;
      const dmg = Math.max(1, Math.round((spell.pvp ?? spell.power) * me.power * (rng.int(100 - SPELL_RULES.spread, 100 + SPELL_RULES.spread) / 100)));
      let hit = warded(foe, "spell", dmg);
      let bounced = 0;
      if (theirs.mirror > 0) {
        bounced = Math.floor((hit * SPELL_RULES.mirrorDuel) / 100);
        hit -= bounced;
        mine.hp -= bounced;
      }
      theirs.hp -= hit;
      const mirrorText = bounced ? ` The Mirror throws ${bounced} back!` : "";
      if (spell.kind === "drain") {
        const back = Math.min(me.maxHp - mine.hp, Math.floor((hit * (me.drainShare ?? SPELL_RULES.drainShare)) / 100));
        mine.hp += back;
        log.push(`${me.name} casts ${spell.name}: ${hit} damage, +${back} health.${mirrorText}`);
      } else log.push(`${me.name} casts ${spell.name}: ${hit} damage.${mirrorText}`);
    } else {
      if (spell) mine.stamina -= spell.cost;
      const { s, dmg: raw } = blow(me, foe, spell?.power ?? 0, rng);
      const dmg = warded(foe, "blow", raw);
      const name = spell ? `${spell.name}! ` : "";
      if (s.result === "miss") log.push(`${name}${me.name} misses.`);
      else if (s.result === "block") log.push(`${name}${foe.name} blocks the blow.`);
      else {
        theirs.hp -= dmg;
        const drink = spell?.leech ? Math.min(me.maxHp - mine.hp, Math.floor((dmg * spell.leech) / 100)) : 0;
        mine.hp += drink;
        const back = reflected(foe, dmg);
        mine.hp -= back;
        log.push(`${name}${me.name} ${s.result === "crit" ? "lands a critical hit" : "hits"}: ${dmg} damage.${drink ? ` +${drink} health.` : ""}${back ? ` ${foe.name}'s gear throws ${back} back.` : ""}`);
      }
    }
    if (mine.waking && theirs.hp < before) {
      mine.waking = false;
      theirs.asleep = false;
      log.push(`${foe.name} wakes up!`);
    }
    const bite = theirs.hp > 0 && !theirs.asleep ? petBlow(me, foe, rng) : null;
    if (bite) {
      theirs.hp -= bite.damage;
      log.push(bite.line);
    }
    for (const [who2, st2] of [[foe, theirs], [me, mine]] as const) {
      if (st2.hp <= 0 && st2.lastStand > 0) {
        st2.hp = 1;
        log.push(`${who2.name} refuses to fall!`);
      }
    }
    theirs.lastStand = Math.max(0, theirs.lastStand - 1);
    theirs.mirror = Math.max(0, theirs.mirror - 1);
    if (mine.hp <= 0) {
      log.push(`${me.name} falls to their own blow thrown back! ${foe.name} wins the duel.`);
      return { winner: (1 - turn) as 0 | 1, log, rounds: Math.ceil((rounds + 1) / 2), hpLeft: left() };
    }
    if (theirs.hp <= 0) {
      log.push(`${foe.name} yields! ${me.name} wins the duel.`);
      return { winner: turn, log, rounds: Math.ceil((rounds + 1) / 2), hpLeft: left() };
    }
    turn = (1 - turn) as 0 | 1;
  }
  const pa = st[0].hp / a.maxHp;
  const pb = st[1].hp / b.maxHp;
  const winner: 0 | 1 = pb > pa ? 1 : 0;
  log.push(`Time! The judges give the duel to ${who[winner].name}.`);
  return { winner, log, rounds: DUEL.maxRounds, hpLeft: left() };
}


/**
 * One blow (or one spell) at another hero in the wilds. Attack against defence decides the damage;
 * the target does not strike back and its gear throws nothing back.
 */
export function pvpStrike(me: Duelist, foe: Duelist, spell: SpellDef | null, rng: Rng): { damage: number; heal: number; line: string } {
  const hit = heroStrike(me, foe, spell, rng);
  const bite = petBlow(me, foe, rng);
  if (!bite) return hit;
  const extra = bite.damage > 0 ? pvpSoftCap(bite.damage, foe.maxHp) : 0;
  const line = bite.damage > 0 ? `Your ${MONSTERS[me.pet!].name} strikes ${foe.name}: ${extra} damage.` : `Your ${MONSTERS[me.pet!].name} misses.`;
  return { ...hit, damage: hit.damage + extra, line: `${hit.line} ${line}` };
}

function heroStrike(me: Duelist, foe: Duelist, spell: SpellDef | null, rng: Rng): { damage: number; heal: number; line: string } {
  if (spell && spell.kind !== "strike") {
    const crit = rng.chance(PVP.spellCritChance);
    const raw = (spell.pvp ?? spell.power) * me.power * (rng.int(100 - PVP.spellSpread, 100 + PVP.spellSpread) / 100) * (crit ? COMBAT.critMultiplier : 1);
    const hit = warded(foe, "spell", pvpSoftCap(Math.max(1, Math.round(raw)), foe.maxHp));
    const heal = spell.kind === "drain" ? Math.floor((hit * (me.drainShare ?? SPELL_RULES.drainShare)) / 100) : 0;
    const what = crit ? `${spell.name}! A critical hit on ${foe.name}: ${hit} damage.` : `${spell.name}: ${hit} damage to ${foe.name}.`;
    return { damage: hit, heal, line: heal ? `${what} +${heal} health.` : what };
  }
  // A blow as in the old game: random attack against random defence, crits hit harder. No flat cap, only the soft one.
  const k = 1 + (spell?.power ?? 0) / 100;
  const att = { ...me, attack: Math.round(me.attack * k), strength: Math.round(me.strength * k) };
  const rolled = strike(att, foe, rng);
  // A crit is your best possible blow against their weakest guard, times the crit multiplier: always above a plain hit.
  const top = Math.max(att.attack, att.strength), low = Math.min(foe.agility, foe.defense);
  const hit = rolled.result === "crit" ? { result: "crit" as const, damage: Math.round(((top * top) / Math.max(1, top + low)) * COMBAT.critMultiplier) } : rolled;
  const s = hit.result !== "miss" && blocks(foe, rng) ? { result: "block" as const, damage: 0 } : hit;
  const dmg = s.damage > 0 ? warded(foe, "blow", pvpSoftCap(s.damage + poisonDamage(me.poison ?? 0), foe.maxHp)) : 0;
  const name = spell ? `${spell.name}! ` : "";
  if (s.result === "miss") return { damage: 0, heal: 0, line: `${name}You miss ${foe.name}.` };
  if (s.result === "block") return { damage: 0, heal: 0, line: `${name}${foe.name} blocks the blow.` };
  const heal = spell?.leech ? Math.floor((dmg * spell.leech) / 100) : 0;
  return {
    damage: dmg,
    heal,
    line: `${name}${s.result === "crit" ? `A critical hit on ${foe.name}` : `You hit ${foe.name}`}: ${dmg} damage.${heal ? ` +${heal} health.` : ""}`,
  };
}
