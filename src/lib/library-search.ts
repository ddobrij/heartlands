// Finds the paragraphs of the library that answer what the player typed, in English,
// Russian or Spanish. Words are compared without their endings, so «мастерство» finds «мастерства».

export type Passage<Id> = {
  id: Id;
  /** Name of the thing the text is about, or the heading right above it; counts more than the text. */
  title: string;
  text: string;
  /** Name of the book: a word found only here helps a little. */
  book?: string;
  /** One of a long list (a monster, a spell): its description counts less than a rule. */
  card?: boolean;
};

/** Words that say nothing about what is looked for. */
const STOP = new Set(
  (
    "a an and are as at be by can do does for from get how i if in is it me my of on or the to what when where which who why with you your " +
    "а без бы быть в вы где для до его ее если есть же за и из или их к как какая какие какой когда ко кто ли лучше между меня мне можно мой моя на надо найти не нужно о об он она они от по почему под при про с сделать сколько со так такое там то только у чем что чтобы это этот я взять получить узнать работает " +
    "al como con cual cuando cuanto cuantos de del donde el en es esta este la las lo los mas me mi no o para pero por porque puedo que quien se si sin su sus tu un una y conseguir obtener"
  ).split(" "),
);

/** Lower case, ё as е, no accents. One letter stays one letter, so places in the text stay the same. */
export function fold(s: string): string {
  let out = "";
  for (const ch of s) {
    const f = ch.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    out += f.length === ch.length ? f : ch;
  }
  return out;
}

const WORD = /[\p{L}\p{N}]+/gu;

/** Endings of Russian, Spanish and English words, the longest first. */
const ENDINGS = (
  "иями ями ами ого его ому ему ыми ими ией иях ях ах ов ев ей ой ий ый ая яя ое ее ые ие ую юю ию ия ии ам ям ом ем ешь ишь ете ите ают яют уют ает яет ует еет ит ят ут ют ет ать ять ить еть а я о е и ы у ю ь й " +
  "ciones cion ing es ed os as s o a e"
)
  .split(" ")
  .sort((a, b) => b.length - a.length);

/** The word without its ending; at least three letters stay. */
export function stem(w: string): string {
  if (/\d/.test(w)) return w;
  const base = w.length > 5 ? w.replace(/(ся|сь)$/, "") : w;
  const end = ENDINGS.find((e) => base.endsWith(e) && base.length - e.length >= (e.length > 1 ? 3 : 2));
  return end ? base.slice(0, -end.length) : base;
}

export type Asked = { word: string; stem: string };

/** The words to look for; if there is nothing but small words, those are looked for. */
export function queryWords(query: string): Asked[] {
  const words = fold(query).match(WORD) ?? [];
  const real = words.filter((w) => !STOP.has(w));
  return [...new Map((real.length ? real : words).map((word) => [stem(word), { word, stem: stem(word) }])).values()];
}

/** How well a word of a text answers: 1 the same word in any form, less for a longer word that begins with it (яд — ядовитый). */
function fit(word: string, a: Asked): number {
  if (stem(word) === a.stem) return 1;
  return word.startsWith(a.word) || (a.stem.length >= 5 && word.startsWith(a.stem)) ? 0.4 : 0;
}

const best = (text: string, a: Asked) => Math.max(0, ...(fold(text).match(WORD) ?? []).map((w) => fit(w, a)));

/** Where the words asked for stand in the text: [from, to). */
export function hits(text: string, asked: Asked[]): [number, number][] {
  const out: [number, number][] = [];
  for (const m of fold(text).matchAll(WORD)) if (asked.some((a) => fit(m[0], a) > 0)) out.push([m.index, m.index + m[0].length]);
  return out;
}

/** "Poison: every blow…" is about poison: the words before the colon are the name of the line. */
const lead = (text: string) => /^([^:.,()]{2,40}): /.exec(text)?.[1] ?? "";

/** The name is just what was asked for, with nothing more in it. */
const isAbout = (name: string, asked: Asked[]) => {
  const words = fold(name).match(WORD) ?? [];
  return words.length > 0 && words.every((w) => asked.some((a) => fit(w, a) === 1));
};

/** The best passages first. With `all`, only those that have every word of the question. */
export function searchPassages<Id>(passages: Passage<Id>[], query: string, { limit = 20, all = false } = {}): Passage<Id>[] {
  const asked = queryWords(query);
  if (asked.length === 0) return [];
  const found = passages.map((p) => asked.map((a) => ({ in: Math.max(2 * best(p.title, a), 2 * best(lead(p.text), a), best(p.text, a) * (p.card ? 0.4 : 1)), book: p.book ? best(p.book, a) : 0 })));
  // A word met in few passages says more than one met everywhere.
  const worth = asked.map((_, i) => Math.log(1 + passages.length / (1 + found.filter((f) => f[i].in > 0).length)));
  const scored = passages.map((p, n) => ({
    p,
    n,
    words: found[n].filter((f) => f.in > 0 || f.book > 0).length,
    inside: found[n].some((f) => f.in > 0),
    score: found[n].reduce((sum, f, i) => sum + (f.in + f.book / 2) * worth[i], 0) + (isAbout(p.title, asked) || isAbout(lead(p.text), asked) ? 3 : 0) - Math.min(p.text.length, 2000) / 4000,
  }));
  const most = Math.max(0, ...scored.filter((s) => s.inside).map((s) => s.words));
  if (most === 0 || (all && most < asked.length)) return [];
  const seen = new Set<string>();
  return scored
    .filter((s) => s.inside && s.words === most)
    .sort((a, b) => b.score - a.score || a.n - b.n)
    .filter(({ p }) => {
      // The same spell stands in two books: once is enough.
      if (p.text.length < 40) return true;
      if (seen.has(p.text)) return false;
      seen.add(p.text);
      return true;
    })
    .slice(0, limit)
    .map((s) => s.p);
}

/** A short piece of the text around the first word found. */
export function snippet(text: string, asked: Asked[], size = 180): string {
  if (text.length <= size) return text;
  const first = hits(text, asked)[0]?.[0] ?? 0;
  let from = Math.max(0, Math.min(first - Math.floor(size / 3), text.length - size));
  if (from > 0) from = text.indexOf(" ", from) + 1;
  let to = Math.min(text.length, from + size);
  if (to < text.length) to = Math.max(text.lastIndexOf(" ", to), from + 1);
  return (from > 0 ? "… " : "") + text.slice(from, to) + (to < text.length ? " …" : "");
}
