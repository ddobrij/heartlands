"use client";

// What fell from a monster: red names you can tap to see what the thing is.

import { useState } from "react";
import { ITEMS, type ItemDef, type ItemKey } from "@/content/items";
import { GEAR, type GearKind } from "@/content/smithing";
import { bonusText, gemOf, isUnique, wornStats } from "@/server/game/jewels";
import { SPELLS, scrollSpell, spellText, type SpellDef } from "@/content/spells";

export type Loot = { key: string } | { gear: { kind: string; name: string; power: number; level: number; durability: number } };

const itemDef = (key: string) => (Object.hasOwn(ITEMS, key) ? (ITEMS[key as ItemKey] as ItemDef) : null);
const lootName = (l: Loot) => ("gear" in l ? l.gear.name : (itemDef(l.key)?.name ?? l.key));

export function LootLine({ loot }: { loot: Loot[] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (loot.length === 0) return null;
  const shown = open !== null ? loot[open] : null;
  return (
    <div className="flex flex-col gap-1">
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-amber-300">Into your bag:</span>
        {loot.map((l, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setOpen(open === i ? null : i)}
            className={`rounded border px-1.5 text-red-400 ${open === i ? "border-red-500" : "border-red-900"} hover:border-red-500`}
          >
            {lootName(l)}
          </button>
        ))}
      </p>
      {shown && <LootDetails loot={shown} />}
    </div>
  );
}

function LootDetails({ loot }: { loot: Loot }) {
  if ("gear" in loot) {
    const g = loot.gear;
    return (
      <p className="rounded border border-zinc-800 p-2 text-sm text-zinc-300">
        <span className="font-bold text-red-400">{g.name}</span>{" "}
        <span>{`${GEAR[g.kind as GearKind]?.stat ?? ""} +${g.power} · level ${g.level} · durability ${g.durability}`}</span>
      </p>
    );
  }
  const def = itemDef(loot.key);
  if (!def) return null;
  const worn = wornStats(loot.key);
  const gem = gemOf(loot.key);
  const spellKey = scrollSpell(loot.key);
  const spell: SpellDef | null = spellKey ? SPELLS[spellKey] : null;
  return (
    <div className="flex flex-col gap-0.5 rounded border border-zinc-800 p-2 text-sm text-zinc-300">
      <p className="font-bold text-red-400">{def.name}</p>
      {def.description && <p className="text-zinc-400">{def.description}</p>}
      {worn && (
        <p>
          <span>{`level ${worn.level}:`}</span> <span className="text-emerald-300">{bonusText(worn.bonus)}</span>
          {isUnique(loot.key) && <span className="text-violet-300"> · unique</span>}
        </p>
      )}
      {gem && !worn && <p className="text-violet-300">Gem: set it into gear at a jeweller.</p>}
      {spell && <p className="text-violet-300">{`${spell.name}: ${spellText(spell)} · from level ${spell.level}`}</p>}
      <p className="text-zinc-500">{`${def.price} gold at the pawnshop`}</p>
    </div>
  );
}
