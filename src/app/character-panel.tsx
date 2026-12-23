"use client";

import { encounterChance } from "@/content/monsters";

import { SETS, SET_PIECES } from "@/content/sets";
import { AVATARS } from "@/content/avatars";
import { bonusText } from "@/server/game/jewels";
import { PERCENT_STATS, SPECIAL, SPECIAL_HELP, SPECIAL_STATS, STAT_LABEL } from "@/content/jewels";

import { SpellBook } from "./spells";
import { skillGear, skillNow } from "./lib/skills";
import { bonusLine } from "@/content/classes";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import {
  ALIGNMENTS,
  NAME_RULES,
  STAT_POINT_EFFECTS,
  type AlignmentKey,
  type StatPointKey,
} from "@/content/character";
import type { CharacterView } from "@/server/game/character-view";
import { GameScreen } from "./game-screen";
import { getJson, postJson } from "./lib/api";
import { UI_ICON } from "@/content/icons";
import { Btn, Icon } from "./ui";

type CharacterResponse = { character: CharacterView | null };

export function CharacterPanel() {
  const character = useQuery({
    queryKey: ["character"],
    queryFn: async () => {
      const data = await getJson<CharacterResponse>("/api/character");
      // Only an explicit `character: null` means "no hero yet"; anything else is a bad answer.
      if (!("character" in data)) throw new Error("The server did not answer properly. Try again in a moment.");
      return data;
    },
    // Health and mana of some classes come back over time; refresh now and then (also after a failed try).
    // Every action already returns a fresh hero, so this is only for idle screens: keep it rare to save the server.
    refetchInterval: 60_000,
  });

  if (character.isPending) return <p className="text-sm text-zinc-500">Loading character…</p>;
  const c = character.data?.character;
  // A hero we already have stays on screen through a failed refresh: the next one fixes it.
  if (c) return <GameScreen c={c} sheet={<CharacterSheet c={c} />} />;
  if (character.isError) return <p className="text-sm text-red-600">{character.error.message}</p>;
  if (c === null) return <CreateCharacterForm />;
  return <p className="text-sm text-zinc-500">Loading character…</p>;
}

function CreateCharacterForm() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [alignment, setAlignment] = useState<AlignmentKey>("NEUTRAL");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await postJson<CharacterResponse>("/api/character", { name, alignment });
      if (data.character) queryClient.setQueryData(["character"], { character: data.character });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 border-t border-zinc-700 pt-6">
      <h2 className="text-xl font-bold">Create your hero</h2>

      <label className="flex flex-col gap-1">
        <span>Name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={NAME_RULES.maxLength}
          autoComplete="off"
          autoCapitalize="words"
          className="rounded border border-zinc-500 bg-transparent px-3 py-3 text-base"
          placeholder="e.g. Aria"
        />
        <span className="text-xs text-zinc-500">
          {NAME_RULES.minLength}–{NAME_RULES.maxLength} English letters, digits, _ or -.
        </span>
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1">Alignment</legend>
        {(Object.keys(ALIGNMENTS) as AlignmentKey[]).map((key) => (
          <label
            key={key}
            className={`flex cursor-pointer flex-col rounded border px-3 py-2 ${
              alignment === key ? "border-zinc-100" : "border-zinc-700"
            }`}
          >
            <span className="flex items-center gap-2">
              <input
                type="radio"
                name="alignment"
                value={key}
                checked={alignment === key}
                onChange={() => setAlignment(key)}
              />
              <span className="font-bold">{ALIGNMENTS[key].label}</span>
            </span>
            <span className="text-sm text-zinc-500">{ALIGNMENTS[key].description}</span>
          </label>
        ))}
      </fieldset>

      <button
        type="submit"
        disabled={busy}
        className="rounded bg-zinc-900 px-4 py-3 font-bold text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-black"
      >
        {busy ? "Creating…" : "Create hero"}
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}

const fmt = (n: number) => n.toLocaleString("en");

/** A filled bar for health, mana, stamina and experience. */
function Bar({ label, icon, value, max, color, note }: { label: string; icon: string; value: number; max: number; color: string; note?: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-zinc-400">
          <span aria-hidden>{icon}</span> <span>{label}</span>
        </span>
        <span className="font-bold text-zinc-100 tabular-nums">
          {fmt(value)} / {fmt(max)}
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-zinc-800" aria-hidden>
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      {note && <span className="text-xs text-emerald-400">{note}</span>}
    </div>
  );
}

/** One fighting stat: the big number is what counts in a fight; under it, where it comes from. */
function StatTile({ label, icon, base, gear, buff = 0, pct = 0, help }: { label: string; icon: string; base: number; gear: number; buff?: number; pct?: number; help?: string }) {
  const total = Math.round((base + gear + buff) * (1 + pct / 100));
  const up = total > base;
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border border-zinc-700/80 bg-zinc-900/60 p-2.5" title={help}>
      <span className="text-xs text-zinc-400">
        <span aria-hidden>{icon}</span> <span>{label}</span>
      </span>
      <span className={`text-2xl font-bold tabular-nums ${up ? "text-amber-200" : total < base ? "text-rose-300" : "text-zinc-100"}`}>{fmt(total)}</span>
      {(gear !== 0 || buff !== 0 || pct !== 0) && (
        <span className="flex flex-wrap gap-x-1.5 text-[11px] leading-tight text-zinc-500">
          <span>{`base ${fmt(base)}`}</span>
          {gear !== 0 && <span className="text-emerald-400">{`gear +${fmt(gear)}`}</span>}
          {buff !== 0 && <span className="text-sky-400">{`elixir +${fmt(buff)}`}</span>}
          {pct !== 0 && <span className={pct > 0 ? "text-amber-400" : "text-rose-400"}>{pct > 0 ? `class +${pct}%` : `class −${-pct}%`}</span>}
        </span>
      )}
    </div>
  );
}

const SKILLS: { key: keyof CharacterView["skills"]; label: string; icon: string }[] = [
  { key: "prospecting", label: "Prospecting", icon: "🔎" },
  { key: "mining", label: "Mining", icon: "⛏" },
  { key: "delving", label: "Delving", icon: "🕳" },
  { key: "herbalism", label: "Herbalism", icon: "🌿" },
  { key: "woodcutting", label: "Woodcutting", icon: "🪓" },
  { key: "fishing", label: "Fishing", icon: "🎣" },
  { key: "alchemy", label: "Alchemy", icon: "⚗" },
  { key: "tailoring", label: "Tailoring", icon: "🧵" },
  { key: "carpentry", label: "Carpentry", icon: "🪚" },
  { key: "jewelcraft", label: "Jewelcraft", icon: "💎" },
  { key: "enchanting", label: "Enchanting", icon: "✨" },
  { key: "smithing", label: "Smithing", icon: "🔨" },
  { key: "taming", label: "Taming", icon: "🐾" },
  { key: "hunting", label: "Hunting", icon: "🏹" },
  { key: "ripper", label: "Ripper", icon: "🔪" },
  { key: "treasure", label: "Treasure hunting", icon: "🗝" },
];

export function CharacterSheet({ c }: { c: CharacterView }) {
  const b = c.classBonus;
  const g = c.gearBonus;
  const span = c.xpForNextLevel;
  const extras = SPECIAL_STATS.filter((k) => k !== "knowledge" && g[k] > 0);
  return (
    <section className="flex flex-col gap-3">
      {/* Who: portrait, name, side, level, class and its bonus. */}
      <div className="flex flex-col gap-2 rounded-lg border border-amber-700/60 bg-gradient-to-br from-amber-950/60 via-zinc-950 to-zinc-950 p-3">
        <div className="flex items-center gap-3">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-amber-600/70 bg-zinc-900 text-4xl shadow-[0_0_12px_rgba(251,191,36,0.2)]">
            {c.avatar ?? "❔"}
          </span>
          <div className="flex min-w-0 flex-col">
            <h2 className="truncate text-lg font-bold text-amber-100" data-notr>
              {c.name}
            </h2>
            <p className="text-zinc-400">
              {ALIGNMENTS[c.alignment].label} · level {c.level} · {c.classTitle}
            </p>
          </div>
        </div>
        {c.heroClass && (b.attack !== 0 || b.defense !== 0 || b.magic !== 0) && (
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                [b.attack, "attack"],
                [b.defense, "defense"],
                [b.magic, "magic power"],
              ] as const
            )
              .filter(([n]) => n !== 0)
              .map(([n, what]) => (
                <span key={what} className={`rounded-full border px-2 py-0.5 ${n > 0 ? "border-emerald-700 bg-emerald-950/50 text-emerald-300" : "border-rose-800 bg-rose-950/50 text-rose-300"}`}>
                  {bonusLine({ attack: 0, defense: 0, magic: 0, [what === "magic power" ? "magic" : what]: n })}
                </span>
              ))}
          </div>
        )}
        <AvatarPicker current={c.avatar} />
      </div>

      {/* Experience and gold. */}
      <div className="flex flex-col gap-2 rounded-lg border border-zinc-700/80 bg-zinc-900/50 p-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-zinc-400">
            <span aria-hidden>⭐</span> <span>Experience</span>
          </span>
          <span className="font-bold text-zinc-100 tabular-nums">{fmt(c.xp)}</span>
        </div>
        {span > 0 ? (
          <>
            <div className="h-2.5 overflow-hidden rounded-full bg-zinc-800" aria-hidden>
              <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-400" style={{ width: `${Math.min(100, (c.xpIntoLevel / span) * 100)}%` }} />
            </div>
            <p className="flex justify-between text-xs text-zinc-500">
              <span>{`${fmt(span - c.xpIntoLevel)} to next level`}</span>
              <span>{Math.floor((c.xpIntoLevel / span) * 100)}%</span>
            </p>
          </>
        ) : (
          <p className="text-xs text-zinc-500">max level</p>
        )}
        <div className="flex items-baseline justify-between gap-2 border-t border-zinc-800 pt-2">
          <span className="text-zinc-400">
            <span aria-hidden>💰</span> <span>Gold</span>
          </span>
          <span className="font-bold text-amber-300 tabular-nums">{fmt(c.gold)}</span>
        </div>
      </div>

      {/* Health, mana, stamina. */}
      <div className="flex flex-col gap-2.5 rounded-lg border border-zinc-700/80 bg-zinc-900/50 p-3">
        <Bar label="Health" icon="❤" value={c.hp} max={c.maxHp} color="bg-gradient-to-r from-rose-600 to-red-400" note={c.lifeBonus > 0 ? `(+${c.lifeBonus} from gems and artifacts)` : undefined} />
        <Bar label="Mana" icon="💧" value={c.mana} max={c.maxMana} color="bg-gradient-to-r from-blue-600 to-sky-400" note={c.manaBonus > 0 ? `(+${c.manaBonus} from gems and artifacts)` : undefined} />
        <Bar label="Stamina" icon="⚡" value={c.stamina} max={c.maxStamina} color="bg-gradient-to-r from-emerald-600 to-lime-400" note={c.staminaBonus > 0 ? `(+${c.staminaBonus} from gems and artifacts)` : undefined} />
      </div>

      {/* Fighting stats: the big number is the total in a fight. */}
      <div className="flex flex-col gap-2">
        <h3 className="font-bold">In a fight</h3>
        <div className="grid grid-cols-2 gap-2">
          <StatTile label="Strength" icon="💪" base={c.strength} gear={g.strength} />
          <StatTile label="Agility" icon="🌀" base={c.agility} gear={g.agility} />
          <StatTile label="Attack" icon="⚔" base={c.attack} gear={g.attack} buff={c.buffs.attack} pct={b.attack} />
          <StatTile label="Defense" icon="🛡" base={c.defense} gear={g.defense} buff={c.buffs.defense} pct={b.defense} />
          <StatTile label="Knowledge" icon="📖" base={c.knowledge} gear={g.knowledge} help={SPECIAL_HELP.knowledge} />
          <StatTile label="Energy" icon="🔮" base={c.energy} gear={g.energy} />
        </div>
        <p className="text-xs text-zinc-500">Auras add more during a fight.</p>
        {extras.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {extras.map((k) => (
              <span key={k} title={SPECIAL_HELP[k]} className="rounded-full border border-emerald-800 bg-emerald-950/40 px-2.5 py-1 text-xs text-emerald-300">
                {`${STAT_LABEL[k]} +${g[k]}${PERCENT_STATS.includes(k) ? "%" : ""}`}
                {k === "gold" && g.gold > SPECIAL.goldMax && <span className="text-zinc-500">{` (works up to +${SPECIAL.goldMax}%)`}</span>}
              </span>
            ))}
          </div>
        )}
      </div>

      {c.statPoints > 0 ? (
        <SpendPoints available={c.statPoints} />
      ) : (
        <p className="text-xs text-zinc-500">Each new level gives 5 stat points to spend here.</p>
      )}

      <div className="flex flex-col gap-1 rounded-lg border border-zinc-700/80 bg-zinc-900/50 p-3">
        <h3 className="font-bold">Gear sets</h3>
        {c.sets.length === 0 ? (
          <p className="text-xs text-zinc-500">
            Sign a weapon, armour and shield with the same word: 2 pieces give half a set bonus, 3 the full one. Class words (Spellbound, Oathsworn…) work
            only for their class.
          </p>
        ) : (
          c.sets.map((s) => (
            <p key={s.word} className={s.works ? "text-amber-300" : "text-zinc-500"}>
              {s.word} {s.pieces}/{SET_PIECES}: {bonusText(SETS[s.word].bonus)}
              {SETS[s.word].magic ? `, +${SETS[s.word].magic}% magic power` : ""} {s.full ? "(full)" : "(half)"}
              {!s.works && " — not your class"}
            </p>
          ))
        )}
      </div>
      <SpellBook c={c} />

      {/* Crafts and trades. */}
      <div className="flex flex-col gap-2">
        <h3 className="font-bold">Skills</h3>
        <div className="grid grid-cols-2 gap-1.5">
          {SKILLS.map((k) => (
            <div key={k.key} className="flex items-center justify-between gap-2 rounded border border-zinc-800 bg-zinc-900/50 px-2.5 py-1.5">
              <span className="truncate text-zinc-400">
                <span aria-hidden>{k.icon}</span> <span>{k.label}</span>
              </span>
              <span className="font-bold text-zinc-100 tabular-nums">
                {skillNow(c, k.key)}
                {skillGear(c, k.key) > 0 && <span className="ml-1 text-[11px] font-normal text-emerald-400">{`+${skillGear(c, k.key)}`}</span>}
              </span>
            </div>
          ))}
        </div>
        <p className="text-xs text-zinc-500">
          {`Green +N: added by worn rings, bracelets and amulets.`} {`Hunting: ${encounterChance(skillNow(c, "hunting"))}% monsters a step.`} {`Ripper: loot +${skillNow(c, "ripper")}% more often; auras in a fight add more.`}
        </p>
      </div>
    </section>
  );
}

function SpendPoints({ available }: { available: number }) {
  const queryClient = useQueryClient();
  const [alloc, setAlloc] = useState<Partial<Record<StatPointKey, number>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const used = Object.values(alloc).reduce((a, b) => a + (b ?? 0), 0);

  function change(key: StatPointKey, delta: number) {
    setAlloc((prev) => {
      const next = Math.max(0, (prev[key] ?? 0) + delta);
      if (delta > 0 && used >= available) return prev;
      return { ...prev, [key]: next };
    });
  }

  function setExact(key: StatPointKey, raw: string) {
    const typed = Math.max(0, Math.floor(Number(raw.replace(/\D/g, "")) || 0));
    setAlloc((prev) => {
      const others = Object.entries(prev).reduce((a, [k, v]) => (k === key ? a : a + (v ?? 0)), 0);
      return { ...prev, [key]: Math.min(typed, Math.max(0, available - others)) };
    });
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const allocation = Object.fromEntries(Object.entries(alloc).filter(([, v]) => v));
      const data = await postJson<CharacterResponse>("/api/character/stats", { allocation });
      if (data.character) queryClient.setQueryData(["character"], { character: data.character });
      setAlloc({});
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="font-bold">
        Stat points: {available - used} / {available}
      </p>
      {(Object.keys(STAT_POINT_EFFECTS) as StatPointKey[]).map((key) => (
        <div key={key} className="flex items-center justify-between gap-2">
          <span>{STAT_POINT_EFFECTS[key].label}</span>
          <span className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => change(key, -1)}
              className="h-9 w-9 text-sky-400"
              aria-label={`Remove point from ${STAT_POINT_EFFECTS[key].label}`}
            >
              −
            </button>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={alloc[key] ? String(alloc[key]) : ""}
              placeholder="0"
              onChange={(e) => setExact(key, e.target.value)}
              onFocus={(e) => e.target.select()}
              className="w-16 rounded border border-zinc-700 bg-zinc-900 px-1 py-1 text-center text-base placeholder:text-zinc-500"
              aria-label={`Points for ${STAT_POINT_EFFECTS[key].label}`}
            />
            <button
              type="button"
              onClick={() => change(key, 1)}
              className="h-9 w-9 text-sky-400"
              aria-label={`Add point to ${STAT_POINT_EFFECTS[key].label}`}
            >
              +
            </button>
          </span>
        </div>
      ))}
      <Btn onClick={save} disabled={busy || used === 0} className="mt-1 flex w-full items-center justify-center gap-2 py-3">
        <Icon name={UI_ICON.scroll} size="1.3em" />
        <span>{busy ? "Saving…" : "Save points"}</span>
      </Btn>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

function AvatarPicker({ current }: { current: string | null }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function pick(avatar: string) {
    setBusy(true);
    try {
      const data = await postJson<CharacterResponse>("/api/character/avatar", { avatar });
      if (data.character) queryClient.setQueryData(["character"], { character: data.character });
      setOpen(false);
    } finally {
      setBusy(false);
    }
  }
  if (!open)
    return (
      <button type="button" className="text-xs text-sky-400 hover:underline" onClick={() => setOpen(true)}>
        {current ? "change portrait" : "choose a portrait"}
      </button>
    );
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {AVATARS.map((a) => (
        <button
          key={a}
          type="button"
          disabled={busy}
          onClick={() => pick(a)}
          className={`flex h-9 w-9 items-center justify-center rounded border text-xl ${a === current ? "border-amber-400" : "border-zinc-700 hover:border-zinc-400"}`}
        >
          {a}
        </button>
      ))}
    </div>
  );
}
