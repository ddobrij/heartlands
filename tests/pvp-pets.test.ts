import { describe, expect, it } from "vitest";
import { duel, pvpStrike, type Duelist } from "@/server/game/duel";
import { MASTERIES, heroWard, dualWields } from "@/content/classes";
import { gearBonus } from "@/server/game/smithing";
import { SIGNATURES } from "@/content/runes";
import { SPELLS, duelSpell, spellText } from "@/content/spells";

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

  it("Deep Sleep in a duel: the foe sleeps, the Stormcaller heals fully and wakes them with a blow", () => {
    const sure = { int: (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1)), chance: (p: number) => p >= 60 };
    const wiz: Duelist = { ...hero, name: "Wiz", maxMana: 500, spells: ["deep_sleep"], hp: 1000 };
    const r = duel(wiz, { ...hero, name: "Foe" }, sure);
    const at = (t: string) => r.log.findIndex((l) => l.includes(t));
    expect(at("Wiz casts Deep Sleep: Foe falls asleep!")).toBeGreaterThan(-1);
    expect(at("Wiz heals fully")).toBeGreaterThan(at("falls asleep"));
    expect(at("Foe wakes up!")).toBeGreaterThan(at("heals fully"));
    expect(r.log.filter((l) => l.includes("casts Deep Sleep")).length).toBe(1);
  });

  it("the Stormcaller's numbers", () => {
    const shield = SIGNATURES.find((s) => s.word === "SKY SHIELD OF THE LIGHTNINGS OF THESSALY")!;
    expect(shield.boost).toBe(80);
    expect(shield.bonus).toEqual({ mana: 300, life: 200 });
  });

  it("the Lich: Soul Feast hits heroes at 55, monsters at 110; his gear", () => {
    expect(SPELLS.soul_feast.power).toBe(110);
    expect(SPELLS.soul_feast.pvp).toBe(55);
    const ward = SIGNATURES.find((s) => s.word === "COLD WARD OF THE BOUND SPIRIT OF VESH")!;
    expect(ward.boost).toBe(55);
    expect(ward.bonus).toEqual({ knowledge: 30 });
  });

  it("the Shaman: Defense -15%, stronger rune gear", () => {
    expect(MASTERIES.spiritcaller.bonus.defense).toBe(-15);
    const drum = SIGNATURES.find((s) => s.word === "DRUM OF THE SMOKE DANCE OF SPIRITCALLERS")!;
    expect(drum.boost).toBe(65);
    expect(drum.bonus).toEqual({ mana: 300, life: 300 });
  });

  it("the Shaman's Circle of Ancestors heals the clan and stays out of duels", () => {
    expect(SPELLS.ancestor_circle.kind).toBe("circle");
    expect(SPELLS.ancestor_circle.level).toBe(120);
    expect(duelSpell(SPELLS.ancestor_circle)).toBe(false);
    expect(spellText(SPELLS.ancestor_circle)).toContain("20–50%");
  });

  it("warriors: Pitfighter and Nightblade Defense 0%, new rune gear", () => {
    expect(MASTERIES.pitfighter.bonus.defense).toBe(0);
    expect(MASTERIES.nightblade.bonus.defense).toBe(0);
    const swords = SIGNATURES.find((s) => s.word === "STORMFAST TWIN SWORDS OF THE IRON KNIGHT")!;
    expect(swords.boost).toBe(100);
    expect(swords.bonus).toEqual({ strength: 300, life: 300 });
  });

  it("the Lich's Grave Breath hits heroes at 120, monsters at 160", () => {
    expect(SPELLS.grave_breath.power).toBe(160);
    expect(SPELLS.grave_breath.pvp).toBe(120);
  });

  it("the Pitfighter takes 20% less from heroes' spells at any level, not from blows", () => {
    expect(heroWard({ mastery: "pitfighter", level: 1 })).toEqual({ spell: 20, blow: 0 });
    expect(heroWard({ mastery: "nightblade", level: 300 })).toBeNull();
  });

  it("a second weapon in the shield's place adds half its power to Attack, only for Pitfighters and Nightblades", () => {
    const gear = [
      { kind: "weapon", power: 1000, equipped: true, durability: 9, offhand: false },
      { kind: "weapon", power: 800, equipped: true, durability: 9, offhand: true },
    ];
    expect(dualWields("pitfighter") && dualWields("nightblade") && !dualWields("ironknight")).toBe(true);
    expect(gearBonus(gear, 1, { mastery: "pitfighter" }).attack).toBe(1400);
    expect(gearBonus(gear, 1, { mastery: "nightblade" }).attack).toBe(1400);
    expect(gearBonus(gear, 1, { mastery: "ironknight" }).attack).toBe(1000);
  });
});
