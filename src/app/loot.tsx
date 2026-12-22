"use client";

// What fell from a monster: red names you can tap to see what the thing is.

import { useState } from "react";
import { ITEMS, type ItemDef, type ItemKey } from "@/content/items";
import { GEAR, type GearKind } from "@/content/smithing";
import { bonusText, gemOf, isUnique, setStats, wornStats } from "@/server/game/jewels";
import { signatureBonus } from "@/server/game/runes";
import { SPELLS, scrollSpell, spellText, type SpellDef } from "@/content/spells";

export type Loot = { key: string } | { gear: { kind: string; name: string; power: number; level: number; durability: number } };

const itemDef = (key: string) => (Object.hasOwn(ITEMS, key) ? (ITEMS[key as ItemKey] as ItemDef) : null);
const lootName = (l: Loot) => ("gear" in l ? l.gear.name : (itemDef(l.key)?.name ?? l.key));

export function LootLine({ loot, level }: { loot: Loot[]; level: number }) {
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
      {shown && <LootDetails loot={shown} level={level} />}
    </div>
  );
}

const STAT_NAME = { attack: "Attack", defense: "Defense", agility: "Agility" } as const;
const SLOT_WORD = { ring: "Ring", bracelet: "Bracelet", amulet: "Amulet" } as Record<string, string>;
const HERB_WORD = { life: "health", mana: "mana", attack: "attack", defense: "defense", stamina: "stamina", poison: "poison" } as const;

/** One labelled line of the card. */
function Row({ label, children, warn }: { label: string; children: React.ReactNode; warn?: boolean }) {
  return (
    <p>
      <span className="text-zinc-500">{label}:</span> <span className={warn ? "font-bold text-red-400" : "text-zinc-200"}>{children}</span>
    </p>
  );
}

/** A stored or carried piece of gear, as the bank, chests and the shelter show it. */
export type GearInfo = {
  kind: string; name: string; title?: string | null; power: number; level: number; grade?: number;
  durability: number; maxDurability: number; gems?: (string | { key: string })[]; tempered?: number; poison?: number; signature?: string | null; maker?: string;
};

export function GearCard({ g, level }: { g: GearInfo; level: number }) {
  const def = GEAR[g.kind as GearKind];
  return (
    <div className="flex flex-col gap-0.5 rounded border border-zinc-800 p-2 text-sm">
      <p className="font-bold text-amber-300">
        {g.title ? `«${g.title}» ` : ""}
        {g.name}
        {g.grade ? ` +${g.grade}` : ""}
      </p>
      {def && <Row label="Type">{def.label}</Row>}
      <Row label="Level" warn={g.level > level}>
        {g.level > level ? <span>{`${g.level} (you are ${level})`}</span> : g.level}
      </Row>
      {def && (
        <Row label={STAT_NAME[def.stat]}>
          <span className="text-emerald-300">+{g.power}</span>
        </Row>
      )}
      <Row label="Durability">
        {g.durability}/{g.maxDurability}
      </Row>
      {g.gems && g.gems.length > 0 && (
        <Row label="Set in">
          {g.gems.map((gem, i) => {
            const k = typeof gem === "string" ? gem : gem.key;
            const st = setStats(k);
            const w = st ? { bonus: { [st.stat]: st.bonus } } : null;
            return (
              <span key={i}>
                {i > 0 && ", "}
                {itemDef(k)?.name ?? k}
                {w && (
                  <>
                    {" ("}
                    <span className="text-emerald-300">{bonusText(w.bonus)}</span>
                    {")"}
                  </>
                )}
              </span>
            );
          })}
        </Row>
      )}
      {!!g.tempered && <Row label="Tempered">{`+${g.tempered}`}</Row>}
      {!!g.poison && <Row label="Poison">{g.poison}</Row>}
      {g.signature && (
        <>
          <Row label="Runes">
            <span data-notr>{g.signature}</span>
          </Row>
          <Row label="Signature bonus">
            <span className="text-emerald-300">{bonusText(signatureBonus(g.signature))}</span>
          </Row>
        </>
      )}
      {g.maker && <Row label="Made by">{g.maker}</Row>}
    </div>
  );
}

/** A thing (not gear) from a bag, vault or chest. */
export function ItemCard({ itemKey, level }: { itemKey: string; level: number }) {
  return <LootDetails loot={{ key: itemKey }} level={level} />;
}

function LootDetails({ loot, level }: { loot: Loot; level: number }) {
  if ("gear" in loot) {
    const g = loot.gear;
    const def = GEAR[g.kind as GearKind];
    return (
      <div className="flex flex-col gap-0.5 rounded border border-zinc-800 p-2 text-sm">
        <p className="font-bold text-red-400">{g.name}</p>
        {def && <Row label="Type">{def.label}</Row>}
        <Row label="Level" warn={g.level > level}>
          {g.level > level ? <span>{`${g.level} (you are ${level})`}</span> : g.level}
        </Row>
        {def && (
          <Row label={STAT_NAME[def.stat]}>
            <span className="text-emerald-300">+{g.power}</span>
          </Row>
        )}
        {def?.needsArrows && <p className="text-xs text-zinc-500">Shoots one arrow a round; needs arrows.</p>}
        <Row label="Durability">
          {g.durability}/{g.durability}
        </Row>
      </div>
    );
  }
  const def = itemDef(loot.key);
  if (!def) return null;
  const worn = wornStats(loot.key);
  const gem = gemOf(loot.key);
  const spellKey = scrollSpell(loot.key);
  const spell: SpellDef | null = spellKey ? SPELLS[spellKey] : null;
  return (
    <div className="flex flex-col gap-0.5 rounded border border-zinc-800 p-2 text-sm">
      <p className="font-bold text-red-400">{def.name}</p>
      {def.description && <p className="text-zinc-400">{def.description}</p>}
      {def.wear && <Row label="Type">{SLOT_WORD[def.wear.slot] ?? def.wear.slot}</Row>}
      {worn && (
        <>
          <Row label="Level" warn={worn.level > level}>
            {worn.level > level ? <span>{`${worn.level} (you are ${level})`}</span> : worn.level}
          </Row>
          <Row label="Gives">
            <span className="text-emerald-300">{bonusText(worn.bonus)}</span>
            {isUnique(loot.key) && <span className="text-violet-300"> · unique</span>}
          </Row>
        </>
      )}
      {gem && <p className="text-violet-300">{worn ? "Wear it, or set it into gear at a jeweller." : "Gem: set it into gear at a jeweller."}</p>}
      {spell && (
        <>
          <Row label="Level" warn={spell.level > level}>
            {spell.level}
          </Row>
          <p className="text-violet-300">{`${spell.name}: ${spellText(spell)}`}</p>
        </>
      )}
      {def.metal && (
        <Row label="Ore for the smith">
          <span>{def.metal.kind === "attack" ? "weapons" : def.metal.kind === "defense" ? "armour" : "any gear"}</span>, <span>{`power ${def.metal.power}`}</span>
        </Row>
      )}
      {def.hide !== undefined && <Row label="Hide quality">{def.hide}</Row>}
      {def.wood !== undefined && <Row label="Wood quality">{def.wood}</Row>}
      {def.nut !== undefined && <Row label="Oil strength">{def.nut}</Row>}
      {def.herb && (
        <Row label="Elixir">
          <span>{HERB_WORD[def.herb.kind]}</span> <span>{`+${def.herb.power}`}</span>
        </Row>
      )}
      <Row label="Pawnshop">{`${def.price} gold`}</Row>
    </div>
  );
}
