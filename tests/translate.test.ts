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
    expect(tr("+5 experience, +3 gold, Cat Pelt goes into your bag.")).toBe("В сумку: +5 опыта, +3 золота, Кошачья шкурка.");
    expect(tr("The street is empty. Animals come back in about 3 min.")).toBe("На улице пусто. Звери вернутся примерно через 3 мин.");
  });
});

describe("translator picks the pattern that understands everything", () => {
  const tr = makeTranslator(RU);
  it("an elixir with a count stays whole", () => {
    expect(tr("Elixir [Attack 30 · Stamina 32] ×1")).toBe("Эликсир [Атака 30 · Выносливость 32] ×1");
    expect(tr("Elixir [Life 154 · Attack 60] ×1")).toBe("Эликсир [Жизнь 154 · Атака 60] ×1");
  });
  it("arena share with prizes", () => {
    expect(tr(" and prizes: 3")).toBe(" и призы: 3");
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

describe("news of 2026-12-17", () => {
  const tr = makeTranslator(RU);
  it("shows the whole outage letter in Russian, line breaks kept", () => {
    const t = tr("Dear heroes of Heartlands!\n\nWe want to be honest about what happened. For a while the game was unavailable: our game server has a monthly data limit, and we went over it. The game is growing, with more heroes and more actions every day, and the server was loading the same hero data again and again far too often. Because of that, the limit ran out sooner than we expected.\n\nWe sincerely apologise for the trouble and for the interrupted journeys. Thank you for your patience!\n\nWhat we have done:\n- Moved to a bigger plan with plenty of headroom, so this limit will not stop the game again.\n- We are reworking the server so it stops loading data it does not need. The game will run faster and more smoothly.\n- Every day we make a backup copy of the whole game, so every hero's progress is safe.\n\nA reminder: Heartlands is on testnet. We are testing the game together with you, so sometimes there are outages, bugs and balance changes. Your reports help us a lot to find them.\n\nMost importantly: all your progress is kept exactly as it is. Levels, experience, gold, items, houses and everything else stay with you and will not be lost.\n\nIf you notice anything strange or something is missing, send us a letter or write on the forum, and we will sort it out.\n\nThank you for being with us!\nThe Heartlands team");
    expect(t?.startsWith("Дорогие герои Heartlands!\n\nХотим честно")).toBe(true);
    expect(t?.endsWith("Команда Heartlands")).toBe(true);
    expect(tr("Why the game was down — and what's next")).toBe("Почему игра не работала — и что дальше");
  });
});

describe("news of 2026-12-17 in Spanish", async () => {
  const { ES } = await import("@/lib/i18n/es");
  it("stays English", () => {
    const t = makeTranslator(ES)("Why the game was down — and what's next");
    expect(t === null || t === "Why the game was down — and what's next").toBe(true);
  });
});

describe("news of 2026-12-21", async () => {
  const { ES } = await import("@/lib/i18n/es");
  const NEWS = "Hear ye, heroes!\n\n⚔️ Strong monsters all over the realm\nMore than 200 new monsters now live in lands of every level, from 10 to 50. Each is 2.1 times stronger than the ordinary monsters of its level and gives 2.1 times more experience.\n- Levels 10–39: five strong monsters of every level. They roam mixed in with the ordinary ones.\n- Levels 40–50: fiends live in the farthest lands, five of every level. Lucifer himself is among them.\n\nLook at your foe's strength before you attack!\n\n🎯 A hero's hit chance\nNot every blow lands now. Hit chance = 40% + 60% × agility ÷ strength, at most 99%. After that the foe may still dodge. The more strength outweighs agility, the more often your blows go wide, so keep strength and agility close.\nCount your own chance in the Hero menu → Hit chance calculator. Your strength and agility with gear and class are already filled in. Change the numbers to try another build.\n\n📖 Maelis's gift: a free reset for 24 hours\nUntil 22 December, 20:30 GMT+8 (15:30 Moscow time), Maelis the Unbinder will reset your stat points for free. Your class, mastery and gold stay with you. Spend your points anew for the new hit chance!\n\n⚠️ Important before the reset: your stamina goes back to the starting one, and your bag shrinks with it: every point in stamina gave one place in the bag. First put spare things in the bank or your house, and only then go to Maelis.\n\n🔨 That's not all\nSeveral more updates come out today, crafts and gathering among them. Follow the Town Crier's news!\n\nGood luck on the roads!";
  it("is shown whole in Russian and Spanish", () => {
    expect(makeTranslator(RU)(NEWS)?.startsWith("Слушайте, герои!")).toBe(true);
    expect(makeTranslator(ES)(NEWS)?.startsWith("¡Oíd, héroes!")).toBe(true);
    expect(makeTranslator(RU)("Realm news: strong monsters, hit chance and Maelis's gift")).toBe("Новости королевства: сильные монстры, меткость и дар Маэлиса");
  });
});

describe("news of 2026-12-21 (new hit chance)", async () => {
  const { ES } = await import("@/lib/i18n/es");
  const NEWS = "Hear ye, heroes!\n\n🎯 A new hit chance\nMany of you wrote that the old hit chance was hard on fighters: a class with a bonus to attack lost the agility it needed to hit. We counted many fights, and from today the rule is new.\nNow the hit chance goes by agility's share of strength + agility:\n- no agility: 40%;\n- agility one third (33%), strength two thirds: 90%;\n- agility half (50%) or more: 99%.\nBetween these points it grows evenly. Strength and agility count with gear and class, as before. After that the foe may still dodge.\nExample: a Wildborn with 1554 strength and 766 agility in battle now hits 90% of the time; by the old rule only 70%.\n\nFighters can now put much more into strength and still hit well.\n\nCount your own chance in the Hero menu → Hit chance calculator.\n\n📖 Maelis's gift is longer\nMaelis the Unbinder will reset your stat points for free until 23 December, 23:00 GMT+8 (18:00 Moscow time). Your class, mastery and gold stay with you.\n\n⚠️ Before the reset: your stamina goes back to the starting one, and your bag shrinks with it. Put spare things in the bank or your house first.\n\nGood luck on the roads!";
  it("is shown whole in Russian and Spanish", () => {
    expect(makeTranslator(RU)(NEWS)?.startsWith("Слушайте, герои!")).toBe(true);
    expect(makeTranslator(ES)(NEWS)?.startsWith("¡Oíd, héroes!")).toBe(true);
    expect(makeTranslator(RU)("Realm news: a new hit chance, Maelis's gift is longer")).toBe("Новости королевства: новая меткость, дар Маэлиса продлён");
  });
});

describe("news of 2026-12-22 (class percent, crafts)", async () => {
  const { ES } = await import("@/lib/i18n/es");
  const NEWS = "Hear ye, heroes!\n\n⚔️ The class percent now works on attack and defense only\nUntil now the class percent raised not only attack and defense, but strength and agility too. From today it works on attack and defense only; strength and agility stay as they are. So hit chance, misses and critical hits no longer depend on the class.\nExample: a Wildborn's +20% attack raises attack by 20% and leaves strength alone.\n\n📖 There is time to reset your points\nYour best spread of points may have changed, so Maelis the Unbinder will reset your stat points for free until 23 December, 23:00 GMT+8 (18:00 Moscow time). Your class, mastery and gold stay with you.\n⚠️ Before the reset: your stamina goes back to the starting one, and your bag shrinks with it. Put spare things in the bank or your house first.\n\n🔨 The furrier and the weaponsmith are fixed\n- Gear made at a workshop now upgrades with any materials of its kind: any pelts; any ores for weapons and armour. No need to repeat the recipe.\n- Forged and sewn gear has no +2000 cap any more. A piece can be upgraded 5 times: a sword +400 grows to +2400.\n- The upgrade chance is never below 10% now.\n\n💍 See what crafted gear gives\nRings, bracelets and amulets of the trades now show on the hero. In the Skills list a green +N from worn things stands next to the total. You see it in the mine, at fishing, when gathering herbs, in the Alchemist's Lab, and for Hunting and Ripper too.\n\nGood luck on the roads!";
  it("is shown whole in Russian and Spanish", () => {
    expect(makeTranslator(RU)(NEWS)?.startsWith("Слушайте, герои!")).toBe(true);
    expect(makeTranslator(ES)(NEWS)?.startsWith("¡Oíd, héroes!")).toBe(true);
    expect(makeTranslator(RU)("Realm news: class percent, crafts, a free reset")).toBe("Новости королевства: процент класса, ремёсла, бесплатный сброс");
  });
});

describe("news of 2026-12-22 (stamina, teleport, treasure maps)", async () => {
  const { ES } = await import("@/lib/i18n/es");
  const NEWS = "Hear ye, heroes!\n\n⚡ Stamina no longer comes back by itself\nFrom now on stamina is restored only by food, drinks, elixirs, the inn, a bed in your house and the newcomers' bench. The +1 timer is gone. Whatever your hero had regained before is saved.\nTake food and elixirs on the road!\n\n🌀 Teleport\n- Members of a clan that holds a castle travel to its walls for 1 stamina. Not while you are kept in the city after a defeat.\n- A friend or tenant with a house key travels to that house for 1 stamina, just like the owner.\n\n🌿 Herbs\n- Which herb you find depends only on the distance from the capital.\n- Herbalism only speeds up how fast a picked herb grows back: 10 minutes up to skill 10, each point above takes off 0.5%, never faster than 1 minute. Worn rings count too.\n- Herb glades by the cities are now round, 17–19 tiles. There is a 5% chance to find any herb of the land there, even the rarest, so newcomers get lucky now and then too.\n\n💎 Jeweller\n- The screen is in tabs: Gems, Artifacts, Recipes, Runes, Enhance gear. The answer shows right under the line you tapped.\n- Soul recipes as in the old game:\n  - 5 Souls of a Seraph make a Soul of an Angel;\n  - one soul of each kind makes Tariel's Stone (level 60, strength/agility +150) or a Soul of a Saint (level 60, life/mana +150);\n  - souls led by the Demon's make a Soul of a Devil (level 100, attack/defense +250).\n- Rare recipes have no Jewelcraft minimum any more. The chance is your skill in percent, at most 90%. On a failure one random part breaks, the rest stay.\n\n🔨 Crafts\n- Bows and staves are made and upgraded as at the forge: level = power / 10. They can be upgraded up to 5 times with any wood. Each next upgrade has a 35% lower chance, but never below 10%. No +2000 cap.\n- The amount between − and + at the forge, in alchemy, cooking and other crafts can now be typed.\n\n🏦 Bank, house chest, post, market\n- The bank and the house chest now have one list with two tabs: kept here and in the bag. Every row shows the level (red when too high), bonuses, gems, tempering, poison and durability. Tap a row for the full card and to pick how many. There is search, a filter and sorting. The highest levels come first.\n- On a long page a ↓ button takes you to the very bottom.\n- Elixirs and poisons can now be sent in a parcel (up to 10 kinds) and sold at the market. What you buy goes straight into your first-aid kit.\n\n🗺️ Treasure maps\nEvery Cartographer now sells a treasure map, one per city. After a sale the next map appears at a random moment within 24 hours. One hero may buy maps in several cities.\n- The cross is 5–20 steps from the city. Only the buyer can dig up the chest there.\n- The map burns after 3 days, so do not wait too long.\n- In the chest: gold from half to twice the map's price (from 200 in Hearthmere to 19 000 in Duskmoor) and one thing of that city, up to level 50.\n\nGood luck on the roads!";
  it("is shown whole in Russian and Spanish", () => {
    expect(makeTranslator(RU)(NEWS)?.startsWith("Слушайте, герои!")).toBe(true);
    expect(makeTranslator(ES)(NEWS)?.startsWith("¡Oíd, héroes!")).toBe(true);
    expect(makeTranslator(RU)("Realm news: stamina, teleport, herbs, jeweller, bank, treasure maps")).toBe("Новости королевства: выносливость, телепорт, травы, ювелир, банк, карты сокровищ");
  });
});
