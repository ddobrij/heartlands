"use client";

import { encounterChance } from "@/content/monsters";

import { SETS, SET_PIECES } from "@/content/sets";
import { AVATARS } from "@/content/avatars";
import { bonusText } from "@/server/game/jewels";
import { PERCENT_STATS, SPECIAL, SPECIAL_HELP, SPECIAL_STATS, STAT_LABEL } from "@/content/jewels";

import { SpellBook } from "./spells";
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
import { Line } from "./ui";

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
    // Stamina comes back over time; refresh now and then (also after a failed try).
    refetchInterval: 10_000,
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

export function CharacterSheet({ c }: { c: CharacterView }) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="flex items-center gap-2 font-bold">
          <span className="flex h-10 w-10 items-center justify-center rounded border border-amber-700/60 bg-zinc-900 text-2xl">{c.avatar ?? "❔"}</span>
          {c.name}
        </h2>
        <AvatarPicker current={c.avatar} />
        <p className="text-zinc-500">
          {ALIGNMENTS[c.alignment].label} · level {c.level} · {c.classTitle}
        </p>
        {c.heroClass && <p className="text-xs text-amber-300/80">{bonusLine(c.classBonus)}</p>}
      </div>
      <div>
        <Line label="Experience">
          {c.xp} ({c.xpForNextLevel ? `${c.xpForNextLevel - c.xpIntoLevel} to next level` : "max level"})
        </Line>
        <Line label="Gold">{c.gold}</Line>
      </div>
      <div>
        <Line label="Health">
          {c.hp}/{c.maxHp}
          {c.lifeBonus > 0 && <span className="text-emerald-400"> (+{c.lifeBonus} from gems and artifacts)</span>}
        </Line>
        <Line label="Mana">{c.mana}/{c.maxMana}</Line>
        <Line label="Stamina">{c.stamina}/{c.maxStamina}</Line>
      </div>
      <div>
        <Line label="Strength">
          {c.strength}
          {c.gearBonus.strength > 0 && <span className="text-emerald-400"> +{c.gearBonus.strength}</span>}
        </Line>
        <Line label="Agility">
          {c.agility}
          {c.gearBonus.agility > 0 && <span className="text-emerald-400"> +{c.gearBonus.agility}</span>}
        </Line>
        <Line label="Attack">
          {c.attack}
          {c.gearBonus.attack > 0 && <span className="text-emerald-400"> +{c.gearBonus.attack}</span>}
        </Line>
        <Line label="Defense">
          {c.defense}
          {c.gearBonus.defense > 0 && <span className="text-emerald-400"> +{c.gearBonus.defense}</span>}
        </Line>
        <Line label="Knowledge">
          {c.knowledge}
          {c.gearBonus.knowledge > 0 && (
            <span className="text-emerald-400" title={SPECIAL_HELP.knowledge}>
              {" "}
              +{c.gearBonus.knowledge}
            </span>
          )}
        </Line>
        {SPECIAL_STATS.filter((k) => k !== "knowledge" && c.gearBonus[k] > 0).map((k) => (
          <Line key={k} label={STAT_LABEL[k]}>
            <span className="text-emerald-400" title={SPECIAL_HELP[k]}>
              {k === "xp" || k === "gold" ? `+${c.gearBonus[k]}` : c.gearBonus[k]}
              {PERCENT_STATS.includes(k) ? "%" : ""}
            </span>
            {((k === "xp" && c.gearBonus.xp > SPECIAL.xpMax) || (k === "gold" && c.gearBonus.gold > SPECIAL.goldMax)) && (
              <span className="text-xs text-zinc-500">{` (works up to +${k === "xp" ? SPECIAL.xpMax : SPECIAL.goldMax}%)`}</span>
            )}
          </Line>
        ))}
        <Line label="Energy">{c.energy}</Line>
      </div>
      <div>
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
      <div>
        <Line label="Prospecting">{c.skills.prospecting}</Line>
        <Line label="Mining">{c.skills.mining}</Line>
        <Line label="Delving">{c.skills.delving}</Line>
        <Line label="Herbalism">{c.skills.herbalism}</Line>
        <Line label="Woodcutting">{c.skills.woodcutting}</Line>
        <Line label="Fishing">{c.skills.fishing}</Line>
        <Line label="Alchemy">{c.skills.alchemy}</Line>
        <Line label="Tailoring">{c.skills.tailoring}</Line>
        <Line label="Carpentry">{c.skills.carpentry}</Line>
        <Line label="Jewelcraft">{c.skills.jewelcraft}</Line>
        <Line label="Enchanting">{c.skills.enchanting}</Line>
        <Line label="Smithing">{c.skills.smithing}</Line>
        <Line label="Taming">{c.skills.taming}</Line>
        <Line label="Hunting">
          {c.skills.hunting} <span className="text-zinc-500">({encounterChance(c.skills.hunting)}% monsters a step)</span>
        </Line>
        <Line label="Ripper">
          {c.skills.ripper} <span className="text-zinc-500">(loot +{c.skills.ripper}% more often; gear and auras add more)</span>
        </Line>
        <Line label="Treasure hunting">{c.skills.treasure}</Line>
      </div>
      {c.statPoints > 0 ? (
        <SpendPoints available={c.statPoints} />
      ) : (
        <p className="text-xs text-zinc-500">Each new level gives 5 stat points to spend here.</p>
      )}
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
            <span className="w-6 text-center">{alloc[key] ?? 0}</span>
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
      <button
        type="button"
        onClick={save}
        disabled={busy || used === 0}
        className="text-left text-sky-400 disabled:text-zinc-600"
      >
        {busy ? "Saving…" : "» Save points"}
      </button>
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
