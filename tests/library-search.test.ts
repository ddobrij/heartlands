import { describe, expect, it } from "vitest";
import { fold, hits, queryWords, searchPassages, snippet } from "@/lib/library-search";

const p = (id: number, title: string, text: string, book = "") => ({ id, title, text, book });
const books = [
  p(1, "", "С 50 уровня можно бесплатно взять одно из двух мастерств.", "Классы и мастерства"),
  p(2, "", "Мана возвращается сама только у Некроманта.", "Характеристики"),
  p(3, "Лаборатория алхимика", "Ядовитые травы дают склянку яда.", "Лавки"),
  p(4, "", "Оружие можно отравить: четверть яда трав.", "Лавки"),
];
const ids = (q: string, o = {}) => searchPassages(books, q, o).map((x) => x.id);

describe("library search", () => {
  it("finds a word in another form and skips small words", () => {
    expect(ids("как получить мастерство?")).toEqual([1]);
    expect(queryWords("как получить мастерство?")).toEqual([{ word: "мастерство", stem: "мастерств" }]);
  });
  it("puts passages with every word first and drops the rest", () => {
    expect(ids("мана некроманта")).toEqual([2]);
    expect(ids("алхимик")).toEqual([3]);
  });
  it("finds a short word only from its beginning", () => {
    expect(ids("яд").sort()).toEqual([3, 4]);
    expect(hits("наряд яда", queryWords("яд"))).toEqual([[6, 9]]);
  });
  it("puts the word itself above longer words, and does not take a workshop for a mastery", () => {
    const list = [p(1, "Ядовитый змей", "Кольца и чешуя."), p(2, "", "Склянка яда бьёт сквозь шкуру."), p(3, "", "Мастерская кожевника.")];
    expect(searchPassages(list, "яд").map((x) => x.id)).toEqual([2, 1]);
    expect(searchPassages(list, "мастерство")).toEqual([]);
  });
  it("puts a rule above a monster that only mentions the word", () => {
    const list = [{ ...p(1, "Гадюка", "Укус, полный яда."), card: true }, p(2, "", "Склянка яда бьёт сквозь шкуру.")];
    expect(searchPassages(list, "яд").map((x) => x.id)).toEqual([2, 1]);
  });
  it("puts the line that explains the word first", () => {
    const list = [p(1, "", "Малый эликсир маны: 60 золота"), p(2, "", "Мана: тратится на заклинания."), p(3, "", "Тут тоже мана.")];
    expect(searchPassages(list, "мана")[0].id).toBe(2);
  });
  it("shows the same text once", () => {
    const text = "Раны затягиваются на ходу, здоровье возвращается быстрее.";
    expect(searchPassages([p(1, "Регенерация", text), p(2, "Регенерация", text)], "раны")).toHaveLength(1);
  });
  it("answers nothing to nothing", () => {
    expect(ids("")).toEqual([]);
    expect(ids("?!")).toEqual([]);
    expect(ids("вертолёт")).toEqual([]);
    expect(ids("мана вертолёт", { all: true })).toEqual([]);
  });
  it("folding keeps places in the text", () => {
    const s = "Ёлка й Poción İ 🛡 щит";
    expect(fold(s)).toHaveLength(s.length);
    expect(fold("Poción Ёж")).toBe("pocion еж");
  });
  it("cuts a long text around the found word", () => {
    const s = snippet("слово ".repeat(100) + "дракон " + "слово ".repeat(100), queryWords("дракон"));
    expect(s).toContain("дракон");
    expect(s.length).toBeLessThan(200);
  });
});
