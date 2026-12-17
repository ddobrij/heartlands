// Turns English game text into another language with a dictionary.
// Keys are English texts; "{0}", "{1}"… stand for any value (a number,
// a name) and are translated again on their own when the dictionary knows them.

export type Dict = Record<string, string>;

const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type Pattern = { re: RegExp; to: string; weight: number };

/** One bonus in a list: "Attack +333", "Block +5%", "Experience +100%". */
const STAT_PART = /^[A-Z][A-Za-z' ]* [+−-]\d[\d,]*%?$/;

export function makeTranslator(dict: Dict) {
  const exact = new Map<string, string>();
  const patterns: Pattern[] = [];
  for (const [key, to] of Object.entries(dict)) {
    if (!to) continue;
    const k = norm(key);
    if (!/\{\d+\}/.test(k)) {
      exact.set(k, to);
      continue;
    }
    const parts = k.split(/(\{\d+\})/);
    const seen = new Set<string>();
    const body = parts
      .map((p) => {
        const m = /^\{(\d+)\}$/.exec(p);
        if (!m) return esc(p);
        if (seen.has(m[1])) return `\\k<g${m[1]}>`;
        seen.add(m[1]);
        return `(?<g${m[1]}>[\\s\\S]*?)`;
      })
      .join("");
    patterns.push({ re: new RegExp(`^${body}$`), to, weight: k.replace(/\{\d+\}/g, "").length });
  }
  // Longer fixed text first: the most specific pattern wins.
  patterns.sort((a, b) => b.weight - a.weight);

  const cache = new Map<string, string | null>();

  /** How sure a match is: an exact text beats any pattern; a pattern counts its fixed text. */
  function weightOf(text: string): number {
    if (exact.has(text)) return Infinity;
    if (!/[A-Za-z]{2}/.test(text)) return -1;
    return patterns.find((p) => p.re.test(text))?.weight ?? -1;
  }

  function core(text: string, depth: number): string | null {
    const hit = exact.get(text);
    if (hit !== undefined) return hit;
    if (depth > 6 || !/[A-Za-z]{2}/.test(text)) return null;
    // A list of bonuses ("Attack +333, Experience +100%"): each part on its own, so a looser
    // pattern cannot swallow the commas and leave half of it in English.
    const parts = text.split(", ");
    if (parts.length > 1 && parts.every((p) => STAT_PART.test(p))) {
      const done = parts.map((p) => core(p, depth + 1));
      if (done.every((t) => t !== null)) return done.join(", ");
    }
    // The most specific pattern wins, unless it leaves a value with words untranslated and a
    // looser one understands everything: "Elixir [Attack 30 · Stamina 32] ×1" is "{0} ×{1}",
    // not "{0} · {1}" cut through the middle of the name.
    let first: string | null = null;
    let tried = 0;
    for (const p of patterns) {
      const m = p.re.exec(text);
      if (!m) continue;
      let whole = true;
      const out = p.to.replace(/\{(\d+)\}/g, (_, i: string) => {
        const v = m.groups?.[`g${i}`] ?? "";
        const t = core(norm(v), depth + 1);
        if (t === null && /[A-Za-z]{2}/.test(v)) whole = false;
        return t === null ? v : /^\s*/.exec(v)![0] + t + /\s*$/.exec(v)![0];
      });
      if (whole) return out;
      first ??= out;
      if (++tried >= 4) break;
    }
    if (first !== null) return first;
    // A count before a thing, as in parcels and loot lists: "3 Tin Ore" → "<name> ×3" (no case endings to get wrong).
    const counted = /^(\d[\d,]*) (\S[\s\S]*)$/.exec(text);
    if (counted) {
      const t = core(counted[2], depth + 1);
      if (t !== null) return counted[1] === "1" ? t : `${t} ×${counted[1]}`;
    }
    // A piece of gear with its own given name: "«Sharp» Iron Sword" keeps the name.
    const titled = /^(«[^»]*») (\S[\s\S]*)$/.exec(text);
    if (titled) {
      const t = core(titled[2], depth + 1);
      if (t !== null) return `${titled[1]} ${t}`;
    }
    return null;
  }

  /** The translation, keeping the text's own leading and trailing spaces; null if unknown. */
  return function tr(text: string): string | null {
    if (!/[A-Za-z]/.test(text)) return null;
    const cached = cache.get(text);
    if (cached !== undefined) return cached;
    const lead = /^\s*/.exec(text)![0];
    const trail = /\s*$/.exec(text)![0];
    // Decorations around a known text, like "📜 {line}" or "★ {line} ★": use the text inside
    // when it matches better than the whole line does.
    const whole = norm(text);
    let t: string | null = null;
    const m = /^([^A-Za-z«"(+\-−\d]*)([\s\S]*?)([^A-Za-z.!?)»"\d%]*)$/u.exec(whole);
    if (m && (m[1] || m[3]) && weightOf(m[2]) >= weightOf(whole) && weightOf(m[2]) >= 0) {
      const inner = core(m[2], 0);
      if (inner !== null) t = m[1] + inner + m[3];
    }
    if (t === null) t = core(whole, 0);
    const out = t === null ? null : lead + t + (text.trim() ? trail : "");
    if (cache.size > 20000) cache.clear();
    cache.set(text, out);
    return out;
  };
}
