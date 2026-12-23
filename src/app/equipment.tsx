"use client";

// The hero's equipment as a grid of slots: tap a slot to see what is worn there and what in the bag fits it.

import { useState } from "react";
import { ITEMS, type ItemDef } from "@/content/items";
import { GEAR, type GearKind } from "@/content/smithing";
import { GEAR_ICON, UI_ICON, itemIcon } from "@/content/icons";
import { SPELLS, type SpellKey } from "@/content/spells";
import { DUAL_WIELD, dualWields } from "@/content/classes";
import type { CharacterView } from "@/server/game/character-view";
import { bonusText, isUnique, wearRefusal, wornStats } from "@/server/game/jewels";
import { GearDetails, GearExtras } from "./item-details";
import { Act, Icon } from "./ui";

type Act_ = (url: string, body?: unknown) => Promise<boolean>;
type Gear = CharacterView["gear"][number];
type GearSlot = "weapon" | "armor" | "shield" | "hat" | "gloves" | "cloak" | "boots";
type ArtSlot = "art1" | "art2" | "art3";
type Cell = { kind: "gear"; slot: GearSlot } | { kind: "art"; slot: ArtSlot } | { kind: "spells" } | { kind: "bag" };

const GRID: Cell[] = [
  // Bag, head and spellbook on top; weapon, body and shield; cloak, gloves and boots; the three artifacts at the bottom.
  { kind: "bag" },
  { kind: "gear", slot: "hat" },
  { kind: "spells" },
  { kind: "gear", slot: "weapon" },
  { kind: "gear", slot: "armor" },
  { kind: "gear", slot: "shield" },
  { kind: "gear", slot: "cloak" },
  { kind: "gear", slot: "gloves" },
  { kind: "gear", slot: "boots" },
  { kind: "art", slot: "art1" },
  { kind: "art", slot: "art2" },
  { kind: "art", slot: "art3" },
];

const SLOT_NAME: Record<GearSlot | ArtSlot, string> = {
  weapon: "Weapon",
  armor: "Armor",
  shield: "Shield",
  hat: "Hat",
  gloves: "Gloves",
  cloak: "Cloak",
  boots: "Boots",
  art1: "Artifact",
  art2: "Artifact",
  art3: "Artifact",
};
const ART_ICON: Record<ArtSlot, string> = { art1: "gem-pendant", art2: "ring", art3: "bracer" };

const slotOf = (kind: string): string => (kind in GEAR ? GEAR[kind as GearKind].slot : kind);
/** A second weapon is worn in the shield's place. */
const wornIn = (g: Gear) => (g.offhand ? "shield" : slotOf(g.kind));
const cellKey = (c: Cell) => (c.kind === "gear" || c.kind === "art" ? c.slot : c.kind);
const SPELL_NAME = (k: string) => SPELLS[k as SpellKey]?.name ?? k;
const itemName = (key: string) => (ITEMS as Record<string, ItemDef>)[key]?.name ?? key;
const gearName = (g: Gear) => (g.title ? `«${g.title}» ` : "") + g.name + (g.grade ? ` +${g.grade}` : "");

export function Equipment({ c, busy, act, onBag }: { c: CharacterView; busy: boolean; act: Act_; onBag: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const worn = (slot: GearSlot) => c.gear.find((g) => g.equipped && wornIn(g) === slot) ?? null;
  const cell = GRID.find((x) => cellKey(x) === open) ?? null;

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">Equipment</h2>
      <div className="grid grid-cols-3 gap-2">
        {GRID.map((x) => {
          const key = cellKey(x);
          let icon = "";
          let label = "";
          let name: string | null = null;
          let tint = "text-zinc-700";
          let wear: number | null = null;
          if (x.kind === "gear") {
            const g = worn(x.slot);
            icon = GEAR_ICON[g?.kind ?? x.slot];
            label = g?.offhand ? "Second hand" : SLOT_NAME[x.slot];
            if (g) {
              name = gearName(g);
              tint = g.durability <= 0 ? "text-red-400" : "text-emerald-300";
              wear = g.maxDurability ? g.durability / g.maxDurability : null;
            }
          } else if (x.kind === "art") {
            const k = c.worn[x.slot];
            icon = ART_ICON[x.slot];
            label = SLOT_NAME[x.slot];
            if (k) {
              name = itemName(k);
              icon = itemIcon(k).name;
              tint = itemIcon(k).tint;
            }
          } else if (x.kind === "spells") {
            icon = UI_ICON.spells;
            label = "Spellbook";
            name = `${c.spells.length}`;
            tint = "text-violet-300";
          } else {
            icon = UI_ICON.inventory;
            label = "Bag";
            name = `${c.bag.used}/${c.bag.size}`;
            tint = "text-amber-600";
          }
          return (
            <button
              key={key}
              type="button"
              onClick={() => (x.kind === "bag" ? onBag() : setOpen(open === key ? null : key))}
              className={`flex aspect-square flex-col items-center justify-center gap-1 rounded border p-1 text-center ${
                open === key ? "border-sky-500 bg-sky-950/40" : name ? "border-zinc-600 bg-zinc-900" : "border-zinc-800 bg-zinc-950"
              }`}
            >
              <Icon name={icon} size="2.4rem" className={tint} />
              <span className="text-[10px] uppercase tracking-wide text-zinc-500">{label}</span>
              {name ? (
                <span className="line-clamp-2 text-xs leading-tight text-zinc-200" data-notr={x.kind === "spells" || x.kind === "bag" ? true : undefined}>
                  {name}
                </span>
              ) : (
                <span className="text-xs text-zinc-700">—</span>
              )}
              {wear !== null && (
                <span className="h-1 w-3/4 overflow-hidden rounded bg-zinc-800">
                  <span className={`block h-full ${wear > 0.3 ? "bg-emerald-500" : "bg-red-500"}`} style={{ width: `${Math.round(wear * 100)}%` }} />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {cell?.kind === "gear" && <GearSlotPanel c={c} slot={cell.slot} busy={busy} act={act} onClose={() => setOpen(null)} />}
      {cell?.kind === "art" && <ArtSlotPanel c={c} slot={cell.slot} busy={busy} act={act} />}
      {cell?.kind === "spells" && <SpellsPanel c={c} />}
    </div>
  );
}

function GearLine({ g, c }: { g: Gear; c: CharacterView }) {
  return (
    <>
      <span className={g.durability <= 0 ? "text-red-400" : "text-zinc-100"}>{gearName(g)}</span>{" "}
      <span className="text-xs text-zinc-500">
        {`${GEAR[g.kind as GearKind]?.stat} +${g.power} · level ${g.level} · ${g.durability}/${g.maxDurability}`}
      </span>
      <span className="text-xs">
        <GearExtras g={g} />
      </span>
      {g.poison > 0 && <span className="text-xs text-lime-400"> ☠ {g.poison}</span>}
      {g.level > c.level && <span className="text-xs text-zinc-500"> (from level {g.level})</span>}
    </>
  );
}

function GearSlotPanel({ c, slot, busy, act, onClose }: { c: CharacterView; slot: GearSlot; busy: boolean; act: Act_; onClose: () => void }) {
  const on = c.gear.find((g) => g.equipped && wornIn(g) === slot) ?? null;
  const fits = c.gear.filter((g) => !g.equipped && !g.listed && slotOf(g.kind) === slot);
  const dual = slot === "shield" && dualWields(c.mastery);
  const blades = dual ? c.gear.filter((g) => !g.equipped && !g.listed && g.kind === "weapon") : [];
  return (
    <div className="flex flex-col gap-1.5 rounded border border-zinc-700 p-2">
      <p className="text-amber-400">{on?.offhand ? "Second hand" : SLOT_NAME[slot]}</p>
      {dual && (
        <p className="text-xs text-zinc-500">
          {`A blade in each hand: a second weapon instead of the shield adds ${DUAL_WIELD.share}% of its power to Attack; its runes work in full.`}
        </p>
      )}
      {on ? (
        <div>
          <p>
            <Icon name={GEAR_ICON[on.kind]} className="mr-1 text-emerald-300" />
            <span className={on.durability <= 0 ? "text-red-400" : "text-zinc-100"}>{gearName(on)}</span>{" "}
            <Act onClick={() => act("/api/bag", { action: "takeoff", gear: [on.id] })} disabled={busy}>
              take off
            </Act>
          </p>
          {on.offhand && <p className="text-xs text-emerald-300">{`In the second hand: attack +${Math.round((on.power * DUAL_WIELD.share) / 100)}`}</p>}
          {/* The same full card as in the bag: nothing has to be taken off to read it. */}
          <GearDetails g={on} heroLevel={c.level} onClose={onClose} />
        </div>
      ) : (
        <p className="text-zinc-500">Nothing is worn here.</p>
      )}
      <p className="mt-1 text-xs text-zinc-500">{fits.length || blades.length ? "In your bag:" : "Nothing in your bag fits here."}</p>
      {fits.map((g) => (
        <p key={g.id}>
          <Icon name={GEAR_ICON[g.kind]} className="mr-1 text-zinc-300" />
          <GearLine g={g} c={c} />{" "}
          <Act onClick={() => act("/api/bag", { action: "wear", gear: [g.id] })} disabled={busy || g.level > c.level || g.durability <= 0}>
            put on
          </Act>
        </p>
      ))}
      {blades.map((g) => (
        <p key={g.id}>
          <Icon name={GEAR_ICON[g.kind]} className="mr-1 text-zinc-300" />
          <GearLine g={g} c={c} />{" "}
          <Act onClick={() => act("/api/bag", { action: "offhand", gear: [g.id] })} disabled={busy || g.level > c.level || g.durability <= 0}>
            take in second hand
          </Act>
        </p>
      ))}
    </div>
  );
}

function ArtSlotPanel({ c, slot, busy, act }: { c: CharacterView; slot: ArtSlot; busy: boolean; act: Act_ }) {
  const key = c.worn[slot];
  const w = key ? wornStats(key) : null;
  const fits = c.items.filter((i) => wornStats(i.key));
  return (
    <div className="flex flex-col gap-1.5 rounded border border-zinc-700 p-2">
      <p className="text-amber-400">{SLOT_NAME[slot]}</p>
      <p className="text-xs text-zinc-500">Any ring, bracelet, amulet or gem fits into any of the three slots. Two alike are fine; a unique artifact only once.</p>
      {key && w ? (
        <p>
          <Icon name={itemIcon(key).name} className={`mr-1 ${itemIcon(key).tint}`} />
          <span className="text-amber-300">{itemName(key)}</span> <span className="text-xs text-zinc-500">{bonusText(w.bonus)}</span>{" "}
          <Act onClick={() => act("/api/artifact", { action: "remove", slot })} disabled={busy}>
            take off
          </Act>
        </p>
      ) : (
        <p className="text-zinc-500">Nothing is worn here.</p>
      )}
      <p className="mt-1 text-xs text-zinc-500">{fits.length ? "In your bag:" : "Nothing in your bag fits here."}</p>
      {fits.map((i) => {
        const iw = wornStats(i.key)!;
        const why = wearRefusal(c.worn, slot, i.key, c.level);
        return (
          <p key={i.key}>
            <Icon name={itemIcon(i.key).name} className={`mr-1 ${itemIcon(i.key).tint}`} />
            <span>{i.name}</span> <span className="text-xs text-zinc-500">×{i.quantity}</span>{" "}
            <span className="text-xs text-zinc-500">
              <span>level</span> {iw.level} · {bonusText(iw.bonus)}
            </span>
            {isUnique(i.key) && <span className="text-xs text-violet-300"> · unique</span>}{" "}
            <Act onClick={() => act("/api/artifact", { action: "wear", item: i.key, slot })} disabled={busy || why !== null}>
              put on
            </Act>
          </p>
        );
      })}
    </div>
  );
}

function SpellsPanel({ c }: { c: CharacterView }) {
  return (
    <div className="flex flex-col gap-1 rounded border border-zinc-700 p-2">
      <p className="text-amber-400">Spellbook</p>
      {c.spells.length === 0 ? (
        <p className="text-zinc-500">You know no spells yet.</p>
      ) : (
        <p className="text-violet-300">
          {c.spells.map((k, i) => (
            <span key={k}>
              {i > 0 && ", "}
              <span>{SPELL_NAME(k)}</span>
            </span>
          ))}
        </p>
      )}
      <p className="text-xs text-zinc-500">The full spellbook is on the hero page (» Characteristics).</p>
    </div>
  );
}
