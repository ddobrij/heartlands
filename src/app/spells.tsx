"use client";

// Spell buttons in a fight (and heals outside it), and the spellbook.

import { CLASSES } from "@/content/classes";
import {
  SPELLS,
  spellSchool,
  spellText,
  type SpellDef,
  type SpellKey,
  paysStamina,
} from "@/content/spells";
import type { CharacterView } from "@/server/game/character-view";
import { useState } from "react";
import { Btn } from "./ui";

type Act = (url: string, body?: unknown) => Promise<boolean>;

export function SpellBar({
  c,
  busy,
  act,
  inFight,
}: {
  c: CharacterView;
  busy: boolean;
  act: Act;
  inFight?: boolean;
}) {
  const list = c.spells.filter(
    (k) => inFight || SPELLS[k].kind === "heal" || SPELLS[k].kind === "aura",
  );
  if (list.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs text-zinc-500">
        ✨ Spells · mana {c.mana}/{c.maxMana} · stamina {c.stamina}/
        {c.maxStamina} · spell power ×{c.spellPower}
      </p>
      <div className="flex flex-wrap gap-2">
        {list.map((k) => {
          const s: SpellDef = SPELLS[k];
          const pay = paysStamina(s) ? c.stamina : c.mana;
          return (
            <Btn
              key={k}
              onClick={() => act("/api/fight/cast", { spell: k })}
              disabled={
                busy ||
                pay < s.cost ||
                (!inFight && s.kind === "heal" && c.hp >= c.maxHp)
              }
              tone={
                s.kind === "heal"
                  ? "go"
                  : s.kind === "strike"
                    ? "gold"
                    : "normal"
              }
              className="px-2 py-1 text-xs"
            >
              {s.name}{" "}
              <span className="opacity-60">
                {s.cost}
                {paysStamina(s) ? " st" : " mp"}
              </span>
            </Btn>
          );
        })}
      </div>
    </div>
  );
}

/** In a fight: one box to choose a spell or strike, and a button to use it. */
export function SpellPicker({
  c,
  busy,
  act,
}: {
  c: CharacterView;
  busy: boolean;
  act: Act;
}) {
  const [chosen, setChosen] = useState<SpellKey | "">("");
  if (c.spells.length === 0) return null;
  const key = chosen && c.spells.includes(chosen) ? chosen : c.spells[0];
  const s: SpellDef = SPELLS[key];
  const pay = paysStamina(s) ? c.stamina : c.mana;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-2">
        <select
          value={key}
          onChange={(e) => setChosen(e.target.value as SpellKey)}
          className="min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-2 text-sm"
        >
          {c.spells.map((k) => {
            const sp: SpellDef = SPELLS[k];
            return (
              <option key={k} value={k}>
                {sp.name} — {sp.cost} {paysStamina(sp) ? "stamina" : "mana"}
              </option>
            );
          })}
        </select>
        <Btn
          onClick={() => act("/api/fight/cast", { spell: key })}
          disabled={busy || pay < s.cost}
          className="px-4 py-2"
        >
          ✨ Cast
        </Btn>
      </div>
      <p className="text-xs text-zinc-500">
        {spellText(s)} · mana {c.mana}/{c.maxMana} · stamina {c.stamina}/
        {c.maxStamina} · power ×{c.spellPower}
      </p>
    </div>
  );
}

/** Everything you can learn on your path, with what you know already. */
export function SpellBook({ c }: { c: CharacterView }) {
  const line = (Object.keys(SPELLS) as SpellKey[]).filter((k) => {
    const s: SpellDef = SPELLS[k];
    if (s.for === "all") return true;
    if (!c.heroClass) return false;
    return (
      s.for === c.heroClass ||
      (CLASSES[c.heroClass].masteries as string[]).includes(s.for)
    );
  });
  return (
    <div>
      <h3 className="font-bold">Spellbook</h3>
      <p className="text-xs text-zinc-500">
        Spell power ×{c.spellPower}: grows with Energy and your class&apos;s
        magic power. Only the spells you know are listed; all of them are in the
        Library («Spells and strikes»).
      </p>
      {line.filter((k) => c.spells.includes(k)).length === 0 && (
        <p className="text-zinc-500">You know no spells yet.</p>
      )}
      {line
        .filter((k) => c.spells.includes(k))
        .map((k) => {
          const s: SpellDef = SPELLS[k];
          return (
            <p key={k}>
              <span className="text-violet-300">{s.name}</span>{" "}
              <span className="text-xs text-zinc-500">
                {spellText(s)} · level {s.level} · {spellSchool(s)}
              </span>
            </p>
          );
        })}
    </div>
  );
}
