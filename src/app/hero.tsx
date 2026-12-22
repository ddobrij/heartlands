"use client";

// The hero menu: everything about your hero in one list, like a character
// book. Some pages open in later stages and say so.

import { withClass } from "@/content/classes";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DISPLAY_GROUPS, type DisplayKey } from "@/content/display";
import { useEffect, useState, type ReactNode } from "react";
import { HeroLink } from "./hero-page";
import { LoginWays } from "./login-ways";
import { COMBAT, MONSTERS, WILD_ZONES, type MonsterKey } from "@/content/monsters";
import { TUTORIAL } from "@/content/tutorial";
import { GUILD } from "@/content/guild";
import { UI_ICON } from "@/content/icons";
import { formatCoords } from "@/server/game/world";
import { ITEMS } from "@/content/items";
import { TRADERS, TRADER_GROUPS, type TraderGroup } from "@/content/quests";
import type { CharacterView } from "@/server/game/character-view";
import { SPECIAL } from "@/content/jewels";
import { blowOdds, hitChance } from "@/server/game/combat";
import { MAX_LEVEL, totalXpForLevel } from "@/server/game/leveling";
import { LANGUAGES, currentLang, setLang, type Lang } from "./translator";
import { THEMES, currentTheme, setTheme, type Theme } from "./theme";
import { getJson, postJson } from "./lib/api";
import { Act, Btn, ClanTag, Divider, Icon, Menu, Tab } from "./ui";

export type HeroPage = "menu" | "stats" | "calc" | "hit" | "quests" | "xp" | "lots" | "display" | "logins";

export function HeroMenu({
  c,
  sheet,
  gearAndBag,
  equipment,
  back,
}: {
  c: CharacterView;
  sheet: ReactNode;
  gearAndBag: ReactNode;
  equipment: ReactNode;
  back: ReactNode;
}) {
  const [page, setPage] = useState<HeroPage | "bag" | "equip">("menu");
  // Each page opens from its top, not where the last one was scrolled to.
  // Braces matter: in new browsers scrollTo returns a promise, and an effect may only return a cleanup function.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [page]);
  const toMenu = (
    <Menu>
      <Act onClick={() => setPage("menu")}>« Hero</Act>
    </Menu>
  );
  if (page !== "menu") {
    return (
      <div className="flex flex-col gap-3">
        {page === "stats" && sheet}
        {page === "bag" && gearAndBag}
        {page === "equip" && equipment}
        {page === "calc" && <AttackCalc c={c} />}
        {page === "hit" && <HitCalc c={c} />}
        {page === "quests" && <Quests c={c} />}
        {page === "xp" && <XpTable level={c.level} />}
        {page === "lots" && <MyLots />}
        {page === "display" && <DisplaySettings c={c} />}
        {page === "logins" && <LoginWays />}
        <Divider />
        {toMenu}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">
        {c.name} <span className="font-normal text-zinc-500">level {c.level}</span>
      </h2>
      <Menu>
        <Act onClick={() => setPage("stats")}>
          <Icon name={UI_ICON.character} />
          » Characteristics{c.statPoints > 0 && <span className="text-amber-300"> ({c.statPoints} points to spend)</span>}
        </Act>
        <Act onClick={() => setPage("equip")}><Icon name={UI_ICON.armour} />» Equipment</Act>
        <Act onClick={() => setPage("bag")}><Icon name={UI_ICON.inventory} />» Inventory</Act>
        <Act onClick={() => setPage("calc")}><Icon name={UI_ICON.arena} />» Attack calculator</Act>
        <Act onClick={() => setPage("hit")}><Icon name={UI_ICON.aim} />» Hit chance calculator</Act>
        <Act onClick={() => setPage("quests")}><Icon name={UI_ICON.scroll} />» Quest journal</Act>
        <Act onClick={() => setPage("xp")}><Icon name={UI_ICON.experience} />» Experience table</Act>
        <Act onClick={() => setPage("lots")}><Icon name={UI_ICON.goods} />» My goods on the market</Act>
        <Act onClick={() => setPage("display")}><Icon name={UI_ICON.settings} />» Display settings</Act>
        <Act onClick={() => setPage("logins")}><Icon name={UI_ICON.signIn} />» Ways to sign in</Act>
      </Menu>
      <Divider />
      {back}
    </div>
  );
}

const rounds = (n: number) => (n === 1 ? "1 round" : `${n} rounds`);

const WILD: MonsterKey[] = [...new Set(WILD_ZONES.flatMap((z) => z.monsters))];

function AttackCalc({ c }: { c: CharacterView }) {
  const [key, setKey] = useState<MonsterKey>(WILD[0]);
  const raw = withClass(
    { strength: c.strength + c.gearBonus.strength, attack: c.attack + c.gearBonus.attack, agility: c.agility + c.gearBonus.agility, defense: c.defense + c.gearBonus.defense },
    c.classBonus,
  );
  const accuracy = c.gearBonus.accuracy;
  const me = { ...raw, accuracy, hit: hitChance(raw.strength, raw.agility, accuracy) };
  const m = MONSTERS[key];
  const mine = blowOdds(me, m);
  const theirs = blowOdds(m, me);
  const avg = (o: ReturnType<typeof blowOdds>) => ((o.min + o.max) / 2) * (1 - o.miss / 100);
  const myRounds = Math.ceil(m.hp / Math.max(0.1, avg(mine)));
  const theirRounds = Math.ceil(c.maxHp / Math.max(0.1, avg(theirs)));
  return (
    <div className="flex flex-col gap-2">
      <h2 className="font-bold">Attack calculator</h2>
      <label className="flex items-center gap-2">
        Against
        <select value={key} onChange={(e) => setKey(e.target.value as MonsterKey)} className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1">
          {WILD.map((k) => (
            <option key={k} value={k}>
              {MONSTERS[k].name} (level {MONSTERS[k].level})
            </option>
          ))}
        </select>
      </label>
      <p>
        <span className="text-zinc-500">You hit for </span>
        {mine.min}–{mine.max}
        <span className="text-zinc-500">, critical up to </span>
        {mine.critMax} <span className="text-zinc-500">· miss {mine.miss}% · critical {mine.crit}%</span>
      </p>
      <p>
        <span className="text-zinc-500">It hits you for </span>
        {theirs.min}–{theirs.max} <span className="text-zinc-500">· miss {theirs.miss}% · critical {theirs.crit}%</span>
      </p>
      <p className={myRounds < theirRounds ? "text-emerald-300" : "text-rose-300"}>
        About {rounds(myRounds)} to win; it needs about {rounds(theirRounds)} to beat you from full health.
      </p>
      <p className="text-xs text-zinc-500">Counts your worn gear. Damage = attack² / (attack + defense).</p>
    </div>
  );
}

/** Try strength, agility and accuracy: the hero's own chance to hit, before the foe dodges. */
function HitCalc({ c }: { c: CharacterView }) {
  const mine = withClass(
    { strength: c.strength + c.gearBonus.strength, attack: c.attack + c.gearBonus.attack, agility: c.agility + c.gearBonus.agility, defense: c.defense + c.gearBonus.defense },
    c.classBonus,
  );
  const [strength, setStrength] = useState(String(mine.strength));
  const [agility, setAgility] = useState(String(mine.agility));
  const [accuracy, setAccuracy] = useState(String(c.gearBonus.accuracy));
  const num = (v: string) => Math.max(0, Math.floor(Number(v) || 0));
  const pct = Math.round(hitChance(num(strength), num(agility), num(accuracy)));
  const field = (label: string, value: string, set: (v: string) => void) => (
    <label className="flex items-center gap-2">
      <span className="w-20">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        value={value}
        onChange={(e) => set(e.target.value)}
        className="w-28 rounded border border-zinc-700 bg-zinc-900 px-2 py-1"
      />
    </label>
  );
  return (
    <div className="flex flex-col gap-2">
      <h2 className="font-bold">Hit chance calculator</h2>
      {field("Strength", strength, setStrength)}
      {field("Agility", agility, setAgility)}
      {field("Accuracy", accuracy, setAccuracy)}
      <p className={pct >= 80 ? "text-emerald-300" : pct >= 60 ? "text-amber-200" : "text-rose-300"}>Your hit chance: {pct}%</p>
      <Act
        onClick={() => {
          setStrength(String(mine.strength));
          setAgility(String(mine.agility));
          setAccuracy(String(c.gearBonus.accuracy));
        }}
      >
        » Use my stats
      </Act>
      <p className="text-xs text-zinc-500">
        Your own strength and agility with gear and class are filled in; change them to try another build. Hit chance goes by
        agility&apos;s share of strength + agility: {COMBAT.hitFloor}% with no agility, {COMBAT.hitMid}% at {COMBAT.hitMidShare}% agility, {COMBAT.hitMax}% from {COMBAT.hitMaxShare}% (equal strength and agility). After that the foe may still dodge.
      </p>
      <p className="text-xs text-zinc-500">
        Each point of Accuracy from things you wear adds {SPECIAL.accuracyHit}% to your hit chance, up to {COMBAT.hitMax}% in all.
      </p>
    </div>
  );
}

function Quests({ c }: { c: CharacterView }) {
  const current = c.tutorial ? c.tutorial.number - 1 : TUTORIAL.length;
  const done = (k: string) => c.quests.includes(k);
  return (
    <div className="flex flex-col gap-1">
      <h2 className="font-bold">Quest journal</h2>
      <p className="text-zinc-400">1. The newcomer&apos;s guide</p>
      {TUTORIAL.map((t, i) => (
        <p key={t.event} className={i < current ? "text-zinc-500 line-through" : i === current ? "text-amber-200" : "text-zinc-600"}>
          {i < current ? "✓" : i === current ? "▸" : "·"} {t.title} <span className="text-xs no-underline">({t.reward.gold} gold)</span>
        </p>
      ))}
      {c.tutorial && <p className="mt-1 text-sm text-zinc-400">{c.tutorial.hint}</p>}

      <p className="mt-3 text-zinc-400">2. The Guild Hall</p>
      <p className="text-sm text-zinc-300">
        Every city has a Guild Hall with {GUILD.tasksPerDay} new tasks every day: hunt monsters around the city or bring goods. Experience, gold and
        prizes.
      </p>

      <p className="mt-3 text-zinc-400">3. Merchant quests</p>
      <p className="text-xs text-zinc-500">
        Traders wait out in the wilds around three cities. Each wants one thing once. Help every trader of a ring, then visit its Trademaster for a bonus.
      </p>
      {(Object.keys(TRADER_GROUPS) as TraderGroup[]).map((g) => {
        const ring = TRADERS.filter((t) => t.group === g);
        const m = TRADER_GROUPS[g].master;
        const helped = ring.filter((t) => done(t.key)).length;
        return (
          <div key={g} className="mt-1 flex flex-col">
            <p className="font-bold text-amber-300">
              {TRADER_GROUPS[g].name} <span className="font-normal text-zinc-500">({helped} of {ring.length})</span>
            </p>
            {ring.map((t) => (
              <p key={t.key} className={done(t.key) ? "text-zinc-500 line-through" : "text-zinc-300"}>
                {done(t.key) ? "✓" : "·"} <span>{t.name}</span>{" "}
                <span className="text-zinc-500" data-notr>
                  {formatCoords(t.x, t.y)}
                </span>{" "}
                <span className="text-xs">
                  — {t.quantity} {ITEMS[t.wants].name}
                </span>
              </p>
            ))}
            <p className={done(m.key) ? "text-zinc-500 line-through" : "text-sky-300"}>
              {done(m.key) ? "✓" : "★"} <span>{m.name}</span>{" "}
              <span className="text-zinc-500" data-notr>
                {formatCoords(m.x, m.y)}
              </span>
            </p>
          </div>
        );
      })}
      <p className="mt-2 text-xs text-zinc-500">A travel map from the Cartographer shows the way.</p>
    </div>
  );
}

const XP_PAGE = 50;

function XpTable({ level }: { level: number }) {
  // Pages of 50 levels; it opens on the page with your level.
  const pages = Math.ceil(MAX_LEVEL / XP_PAGE);
  const [page, setPage] = useState(() => Math.floor((level - 1) / XP_PAGE));
  const from = page * XP_PAGE + 1;
  const rows = Array.from({ length: Math.min(XP_PAGE, MAX_LEVEL - from + 1) }, (_, i) => from + i);
  const nav = (
    <p className="flex flex-wrap gap-x-2 gap-y-1 text-sm">
      {Array.from({ length: pages }, (_, i) => (
        <Tab key={i} on={i === page} onClick={() => setPage(i)}>
          {`${i * XP_PAGE + 1}–${Math.min(MAX_LEVEL, (i + 1) * XP_PAGE)}`}
        </Tab>
      ))}
    </p>
  );
  return (
    <div className="flex flex-col">
      <h2 className="mb-1 font-bold">Experience table</h2>
      <p className="mb-1 text-xs text-zinc-500">Level L needs about L⁴/4 experience in total, 1.5% less; the table shows the total from the start.</p>
      {nav}
      <div className="my-2">
        {rows.map((l) => (
          <p key={l} className={l === level ? "font-bold text-amber-200" : l < level ? "text-zinc-500" : ""}>
            <span className="inline-block w-20">level {l}</span>
            {totalXpForLevel(l).toLocaleString("en")}
          </p>
        ))}
      </div>
      {nav}
    </div>
  );
}

type Lot = { id: string; mine: boolean; price: number; quantity: number; name: string };

function MyLots() {
  const lots = useQuery({ queryKey: ["market"], queryFn: () => getJson<{ lots: Lot[] }>("/api/market") });
  const mine = lots.data?.lots.filter((l) => l.mine) ?? [];
  return (
    <div className="flex flex-col gap-1">
      <h2 className="font-bold">My goods on the market</h2>
      {lots.isPending && <p className="text-zinc-500">Loading…</p>}
      {lots.isError && <p className="text-red-400">{lots.error.message}</p>}
      {lots.data && mine.length === 0 && <p className="text-zinc-500">Nothing for sale. Market Row is at [1S / 2E] in the city.</p>}
      {mine.map((l) => (
        <p key={l.id}>
          {l.name} ×{l.quantity} <span className="text-amber-300">{l.price} gold each</span>
        </p>
      ))}
      {mine.length > 0 && <p className="text-xs text-zinc-500">To take a lot back, go to Market Row.</p>}
    </div>
  );
}

export function Online({ onOpen }: { onOpen: (name: string) => void }) {
  const q = useQuery({
    queryKey: ["online"],
    queryFn: () => getJson<{ online: { name: string; level: number; tag?: string | null }[]; minutes: number }>("/api/online"),
  });
  if (q.isPending) return <p className="text-zinc-500">Loading…</p>;
  if (q.isError) return <p className="text-red-400">{q.error.message}</p>;
  return (
    <div className="flex flex-col gap-1">
      <h2 className="font-bold">Online ({q.data.online.length})</h2>
      {q.data.online.map((h) => (
        <p key={h.name}>
          <ClanTag tag={h.tag} />
          <HeroLink name={h.name} onOpen={onOpen} /> <span className="text-zinc-500">[{h.level}]</span>
        </p>
      ))}
      <p className="text-xs text-zinc-500">Heroes who did something in the last {q.data.minutes} minutes.</p>
    </div>
  );
}

/** Turn parts of the screen on and off (saved on the server). */
function LanguagePicker() {
  const [lang] = useState<Lang>(() => currentLang());
  return (
    <label className="flex flex-col gap-1">
      <span className="font-bold">Language</span>
      <select
        data-notr
        translate="no"
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-2"
      >
        {(Object.keys(LANGUAGES) as Lang[]).map((k) => (
          <option key={k} value={k}>
            {LANGUAGES[k]}
          </option>
        ))}
      </select>
      <span className="text-xs text-zinc-500">The game reloads in the chosen language. You can also switch it with EN · RU · ES at the top of the screen.</span>
    </label>
  );
}

function ThemePicker() {
  const [theme, pick] = useState<Theme>(() => currentTheme());
  return (
    <div className="flex flex-col gap-1">
      <span className="font-bold">Theme</span>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {(Object.keys(THEMES) as Theme[]).map((k) => {
          const t = THEMES[k];
          const on = k === theme;
          return (
            <button
              key={k}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setTheme(k);
                pick(k);
              }}
              className={`flex items-center gap-3 rounded border px-2 py-2 text-left ${on ? "border-amber-400" : "border-zinc-700 hover:border-zinc-500"}`}
            >
              <span className="flex shrink-0 overflow-hidden rounded border border-zinc-600" aria-hidden>
                {t.swatch.map((col) => (
                  <span key={col} className="h-7 w-4" style={{ background: col }} />
                ))}
              </span>
              <span className="flex flex-col">
                <span className={on ? "font-bold text-amber-300" : "text-zinc-200"}>
                  {on ? "✓ " : ""}
                  {t.name}
                </span>
                <span className="text-xs text-zinc-500">{t.note}</span>
              </span>
            </button>
          );
        })}
      </div>
      <span className="text-xs text-zinc-500">The theme changes at once and is kept on this device.</span>
    </div>
  );
}

function DisplaySettings({ c }: { c: CharacterView }) {
  const queryClient = useQueryClient();
  const [hidden, setHidden] = useState<Set<string>>(new Set(c.hiddenUi));
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toggle = (key: DisplayKey) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  async function save() {
    setBusy(true);
    setNote(null);
    try {
      const data = await postJson<{ character: CharacterView }>("/api/display", { hidden: [...hidden] });
      if (data.character) queryClient.setQueryData(["character"], { character: data.character });
      setNote("Saved.");
    } catch (err) {
      setNote(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">Display settings</h2>
      <ThemePicker />
      <LanguagePicker />
      <p className="text-zinc-500">Choose what the game shows. Hide what you rarely use.</p>
      {DISPLAY_GROUPS.map((g, i) => (
        <fieldset key={g.title} className="flex flex-col gap-1">
          <legend className="font-bold">
            {i + 1}. {g.title}
            {g.stage && <span className="text-xs font-normal text-zinc-500"> (works from stage {g.stage})</span>}
          </legend>
          <p className="text-xs text-zinc-500">{g.note}</p>
          {g.options.map((o, j) => (
            <label key={o.key} className="flex items-center gap-2 py-1">
              <input type="checkbox" className="h-5 w-5 shrink-0 accent-sky-500" checked={!hidden.has(o.key)} onChange={() => toggle(o.key)} />
              <span>
                <span className="text-zinc-500">
                  {i + 1}.{j + 1}.
                </span>{" "}
                {o.label}
              </span>
            </label>
          ))}
        </fieldset>
      ))}
      {hidden.has("hero") && (
        <p className="text-xs text-amber-400">Without the Hero link, a small “» Display settings” link stays on the screen so you can come back.</p>
      )}
      <Btn onClick={save} disabled={busy} className="w-full py-3">
        Save
      </Btn>
      {note && <p className="text-emerald-400">{note}</p>}
    </div>
  );
}
