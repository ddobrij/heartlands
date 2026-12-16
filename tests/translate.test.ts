import { describe, expect, it } from "vitest";
import { makeTranslator } from "@/lib/i18n/translate";
import { RU } from "@/lib/i18n/ru";

describe("translator", () => {
  const tr = makeTranslator(RU);
  it("translates whole texts and keeps outer spaces", () => {
    expect(tr("Attack")).toBe("Атака");
    expect(tr(" Attack ")).toBe(" Атака ");
  });
  it("fills values and translates names inside them", () => {
    expect(tr("You hit the Ogre Brute for 44.")).toBe("Вы бьёте: Огр-громила, 44 урона.");
    expect(tr("The Grey Wolf misses you.")).toBe("Серый волк промахивается.");
    expect(tr("You drink the Small healing elixir.")).toBe("Вы выпиваете: Малый эликсир лечения.");
  });
  it("leaves unknown text and numbers alone", () => {
    expect(tr("Zzqx blorp")).toBeNull();
    expect(tr("1234")).toBeNull();
  });
  it("every Russian line keeps the values of its English line", () => {
    for (const [k, v] of Object.entries(RU)) {
      const need = [...new Set(k.match(/\{\d+\}/g) ?? [])].sort();
      const has = [...new Set(v.match(/\{\d+\}/g) ?? [])].sort();
      expect(has, k).toEqual(need);
    }
  });
});

describe("translator lists", () => {
  const tr = makeTranslator(RU);
  it("translates reward lists piece by piece", () => {
    expect(tr("+5 experience, +3 gold, Cat Pelt goes into your bag.")).toBe("+5 опыта, +3 золота, Кошачья шкурка — в сумку.");
    expect(tr("The street is empty. Animals come back in about 3 min.")).toBe("На улице пусто. Звери вернутся примерно через 3 мин.");
  });
});

describe("Spanish", async () => {
  const { ES } = await import("@/lib/i18n/es");
  const tr = makeTranslator(ES);
  it("translates fights and rewards", () => {
    expect(tr("You hit the Ogre Brute for 44.")).toBe("Golpeas a Ogro bruto: 44.");
    expect(tr("+5 experience, +3 gold, Cat Pelt goes into your bag.")).toBe("+5 de experiencia, +3 de oro, Piel de gato va a tu bolsa.");
  });
  it("has the same keys as Russian", () => {
    expect(Object.keys(RU).filter((k) => !(k in ES))).toEqual([]);
  });
});

describe("decorated lines", () => {
  it("translates the text inside emoji and stars", () => {
    const tr = makeTranslator(RU);
    expect(tr("📜 Task done: Clear the streets! Reward: 3 gold.")).toBe("📜 Задание выполнено: Очистите улицы! Награда: 3 золота.");
    expect(tr("★ Level up! You are now level 2. +5 stat points. ★")).toMatch(/^★ .*2.* ★$/);
  });
});

describe("decorated keys", () => {
  it("keeps a whole-line match when it is better", () => {
    expect(makeTranslator(RU)("★ Level 1 · 0/8 exp")).toMatch(/^★ Уровень 1 · /);
  });
});

describe("counted things", () => {
  it("translates item names after a count, the count going after the name", () => {
    const tr = makeTranslator(RU);
    expect(tr("Parcel: 1 Tin Ore")).toBe("Посылка: Оловянная руда");
    expect(tr("Parcel: 25 gold, 3 Rat Pelt")).toBe("Посылка: 25 золота, Крысиная шкурка ×3");
  });
  it("keeps unknown things as they are", () => {
    expect(makeTranslator(RU)("Parcel: 2 Zorblax")).toBe("Посылка: 2 Zorblax");
  });
});

describe("bonus lists", () => {
  it("translates every bonus in a list, percents included", () => {
    const tr = makeTranslator(RU);
    expect(tr("level 50: Attack +333, Experience +100%")).toBe("уровень 50: Атака +333, Опыт +100%");
    expect(tr("Attack +333, Block +5%")).toBe("Атака +333, Блок +5%");
    expect(tr("Experience +30%, Gold +30%")).toBe("Опыт +30%, Золото +30%");
  });
});
