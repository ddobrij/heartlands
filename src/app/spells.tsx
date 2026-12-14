"use client";

// The spell picker (in a fight, and heals and auras outside it), and the spellbook.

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

/**
 * One box to choose a spell and a button to cast it. In a fight: every spell.
 * Outside a fight: heals and auras, always shown (a heal waits while health is full).
 */
export function SpellPicker({
  c,
  busy,
  act,
  outside = false,
}: {
  c: CharacterView;
  busy: boolean;
  act: Act;
  outside?: boolean;
}) {
  const [chosen, setChosen] = useState<SpellKey | "">("");
  const list = outside ? c.spells.filter((k) => SPELLS[k].kind === "heal" || SPELLS[k].kind === "aura") : c.spells;
  if (list.length === 0) return null;
  const key = chosen && list.includes(chosen) ? chosen : list[0];
  const s: SpellDef = SPELLS[key];
  const pay = paysStamina(s) ? c.stamina : c.mana;
  const full = outside && s.kind === "heal" && c.hp >= c.maxHp;
  return (
    <div className="flex flex-col gap-1">
      {outside && <p className="text-sm text-zinc-500">Spells:</p>}
      <div className="flex gap-2">
        <select
          value={key}
          onChange={(e) => setChosen(e.target.value as SpellKey)}
          className="min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-2 text-sm"
        >
          {list.map((k) => {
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
          disabled={busy || pay < s.cost || full}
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
