import { describe, expect, it } from "vitest";
import { duel, pvpStrike, type Duelist } from "@/server/game/duel";
import { MASTERIES, heroWard } from "@/content/classes";
import { SIGNATURES } from "@/content/runes";

const rng = { int: (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1)), chance: (p: number) => Math.random() * 100 < p };
const base = { maxMana: 100, maxStamina: 60, power: 1, spells: [] };
const hero: Duelist = { ...base, name: "Hero", strength: 200, attack: 200, agility: 150, defense: 150, maxHp: 3000 };

describe("pets in PvP", () => {
  it("a pet strikes in a duel and helps win", () => {
    const r = duel({ ...hero, name: "Owner", pet: "world_serpent" }, hero, rng);
    expect(r.log.some((l) => l.startsWith("Owner's World Serpent"))).toBe(true);
    let wins = 0;
    for (let i = 0; i < 200; i++) if (duel({ ...hero, name: "Owner", pet: "world_serpent" }, hero, rng).winner === 0) wins++;
    expect(wins).toBeGreaterThan(140);
  });

  it("a pet never hits harder than its owner's usual blow", () => {
    const weakOwner: Duelist = { ...hero, name: "Weak", strength: 20, attack: 20, pet: "world_serpent" };
    const cap = Math.round(((20 * 20) / (20 + 150)));
    for (let i = 0; i < 50; i++) {
      const r = duel(weakOwner, hero, rng);
      for (const l of r.log.filter((x) => x.startsWith("Weak's World Serpent strikes"))) expect(Number(/(\d+) damage/.exec(l)![1])).toBeLessThanOrEqual(cap);
    }
  });

  it("the pet joins a blow on the map", () => {
    let seen = false;
    for (let i = 0; i < 30 && !seen; i++) seen = pvpStrike({ ...hero, pet: "world_serpent" }, hero, null, rng).line.includes("Your World Serpent");
    expect(seen).toBe(true);
  });

  it("the Pathfinder's numbers", () => {
    expect(MASTERIES.pathfinder.bonus).toEqual({ attack: 0, defense: 30, magic: 0 });
    const shield = SIGNATURES.find((s) => s.word === "SHIELD OF THE FEARLESS SEEKERS OF HOARDS")!;
    expect(shield.boost).toBe(100);
    expect(shield.bonus).toEqual({ agility: 333 });
  });

  it("the Hexlord's numbers", () => {
    expect(MASTERIES.hexlord.bonus).toEqual({ attack: 0, defense: -20, magic: 40 });
    const ward = SIGNATURES.find((s) => s.word === "UNBREAKABLE WARD OF THE CRUEL HEX WEAVER")!;
    expect(ward.boost).toBe(100);
    expect(ward.bonus).toEqual({ mana: 444, life: 444 });
  });

  it("from level 250 a Hexlord takes less damage from heroes", () => {
    expect(heroWard({ mastery: "hexlord", level: 249 })).toBeNull();
    expect(heroWard({ mastery: "hexlord", level: 250 })).toEqual({ spell: 44, blow: 33 });
    expect(heroWard({ mastery: "starseer", level: 300 })).toBeNull();
    const fixed = { int: (a: number, b: number) => Math.round((a + b) / 2), chance: () => false };
    const hit = (ward: { spell: number; blow: number } | null) => pvpStrike(hero, { ...hero, ward }, null, fixed).damage;
    expect(hit({ spell: 44, blow: 33 })).toBe(Math.max(1, Math.round((hit(null) * 67) / 100)));
  });
});
