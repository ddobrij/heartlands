"use client";

// A card with everything known about one thing in the bag: opens under its row
// when you tap the name. Labels and values sit in their own spans, so each is translated.

import type { ReactNode } from "react";
import type { CharacterView } from "@/server/game/character-view";
import { GEAR, type GearKind, type Material } from "@/content/smithing";
import { ITEMS, type ItemDef } from "@/content/items";
import { SPELLS, scrollSpell } from "@/content/spells";
import { STAT_LABEL } from "@/content/jewels";
import { bonusText, gemStats, isUnique, wornStats } from "@/server/game/jewels";
import { foodOf, foodText } from "@/content/food";

type GearView = CharacterView["gear"][number];
type ItemView = CharacterView["items"][number];

function Row({ label, children, tone = "text-zinc-200" }: { label: string; children: ReactNode; tone?: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-zinc-800/70 py-1 last:border-0">
      <span className="shrink-0 whitespace-nowrap text-zinc-500">{label}</span>
      <span className={`text-right ${tone}`}>{children}</span>
    </div>
  );
}

function Card({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div className="mt-1.5 rounded-lg border border-zinc-700 bg-zinc-900/80 px-3 py-2 text-sm shadow-sm">
      {children}
      <button type="button" onClick={onClose} className="mt-1 text-xs text-sky-400 hover:underline">
        Hide details
      </button>
    </div>
  );
}

/** The gear a material goes into, each with the stat it adds. */
function GoesInto({ material }: { material: Material | "any" }) {
  const kinds = (Object.keys(GEAR) as GearKind[]).filter((k) =>
    material === "any" ? GEAR[k].metal === "attack" || GEAR[k].metal === "defense" : GEAR[k].metal === material,
  );
  return (
    <Row label="Goes into">
      {kinds.map((k, n) => (
        <span key={k}>
          {n > 0 && ", "}
          <span>{GEAR[k].label}</span> <span className="text-zinc-500">(<span>{STAT_LABEL[GEAR[k].stat]}</span>)</span>
        </span>
      ))}
    </Row>
  );
}

/** Ten small marks, the first `n` lit: how strong an ore is on its 1–10 scale. */
function Pips({ n, tone }: { n: number; tone: string }) {
  return (
    <span className="ml-2 inline-flex gap-0.5 align-middle" aria-hidden>
      {Array.from({ length: 10 }, (_, k) => (
        <span key={k} className={`inline-block h-2.5 w-1.5 rounded-sm ${k < n ? tone : "bg-zinc-700"}`} />
      ))}
    </span>
  );
}

export const METAL_TONE = { attack: "text-red-400", defense: "text-sky-400", any: "text-amber-300" } as const;
const HERB_LABEL = { life: "Life", mana: "Mana", attack: "Attack", defense: "Defense", stamina: "Stamina", poison: "Poison" } as const;

export function GearDetails({ g, heroLevel, onClose }: { g: GearView; heroLevel: number; onClose: () => void }) {
  const def = GEAR[g.kind as GearKind];
  const broken = g.durability <= 0;
  const found = g.metals.startsWith("Found on");
  const worn = g.durability / Math.max(1, g.maxDurability);
  return (
    <Card onClose={onClose}>
      <Row label="Type">{def?.label ?? g.kind}</Row>
      {def && (
        <Row label={STAT_LABEL[def.stat]} tone="text-amber-300 font-bold">
          +{g.power}
        </Row>
      )}
      <Row label="Wear from level" tone={g.level > heroLevel ? "text-red-400" : "text-zinc-200"}>
        {g.level}
      </Row>
      <Row label="Durability" tone={broken ? "text-red-400" : worn < 0.25 ? "text-amber-400" : "text-zinc-200"}>
        {g.durability} / {g.maxDurability}
      </Row>
      {g.grade > 0 && <Row label="Upgrades">+{g.grade}</Row>}
      {g.tempered > 0 && <Row label="Tempered">{g.tempered}</Row>}
      {g.poison > 0 && (
        <Row label="Poison" tone="text-lime-400">
          {g.poison}
        </Row>
      )}
      {g.gems.map((s, i) => {
        const st = gemStats(s.key);
        return (
          <Row key={i} label={i === 0 ? "Stones" : ""} tone="text-violet-300">
            <span>{s.name}</span>
            {st && (
              <>
                {" "}
                <span className="text-zinc-400">
                  <span>{STAT_LABEL[st.stat]}</span> +{st.bonus}
                </span>
              </>
            )}
          </Row>
        );
      })}
      {found ? (
        <Row label="Found on">{g.metals.replace(/^Found on (a |an )?/, "")}</Row>
      ) : (
        <>
          <Row label="Made by">{g.maker}</Row>
          <Row label="Materials">
            {g.metals.split(", ").map((m, k) => (
              <span key={k}>
                {k > 0 && ", "}
                <span>{m}</span>
              </span>
            ))}
          </Row>
        </>
      )}
      {g.signedBy && <Row label="Signed by">{g.signedBy}</Row>}
      {g.gemmedBy && <Row label="Stones set by">{g.gemmedBy}</Row>}
      <Row label="Status" tone={broken ? "text-red-400" : g.equipped ? "text-emerald-400" : "text-zinc-200"}>
        {broken ? "broken" : g.equipped ? "worn" : "in the bag"}
      </Row>
    </Card>
  );
}

export function ItemDetails({ i, known, heroLevel, onClose }: { i: ItemView; known: string[]; heroLevel: number; onClose: () => void }) {
  const def = (ITEMS as Record<string, ItemDef>)[i.key];
  const spell = scrollSpell(i.key);
  const sp = spell ? SPELLS[spell] : null;
  const wear = wornStats(i.key);
  const gem = gemStats(i.key);
  const food = foodOf(i.key);
  return (
    <Card onClose={onClose}>
      <Row label="In the bag">×{i.quantity}</Row>
      <Row label="Pawnshop price" tone="text-amber-300">
        {i.quantity > 1 ? `${i.price} each, ${i.price * i.quantity} for all` : i.price}
      </Row>
      {def?.metal && (
        <>
          <Row label={def.metal.kind === "any" ? "Attack and defense" : STAT_LABEL[def.metal.kind]} tone={`${METAL_TONE[def.metal.kind]} font-bold`}>
            +{def.metal.power}
            {def.metal.kind !== "any" && (
              <>
                {" "}
                <span className="font-normal text-zinc-500">
                  <span>{`of ${10}`}</span>
                </span>
                <Pips n={def.metal.power} tone={def.metal.kind === "attack" ? "bg-red-400" : "bg-sky-400"} />
              </>
            )}
          </Row>
          <GoesInto material={def.metal.kind} />
        </>
      )}
      {def?.herb && (
        <Row label="Elixir" tone={def.herb.kind === "poison" ? "text-lime-400" : "text-emerald-300"}>
          <span>{HERB_LABEL[def.herb.kind]}</span> {def.herb.power}
        </Row>
      )}
      {def?.wood !== undefined && (
        <>
          <Row label="Wood quality" tone="text-amber-300 font-bold">{def.wood}</Row>
          <GoesInto material="wood" />
        </>
      )}
      {def?.hide !== undefined && (
        <>
          <Row label="Leather quality" tone="text-amber-300 font-bold">{def.hide}</Row>
          <GoesInto material="hide" />
        </>
      )}
      {def?.nut !== undefined && <Row label="Oil strength">{def.nut}</Row>}
      {food && <Row label="When eaten">{foodText(food)}</Row>}
      {gem && (
        <>
          <Row label="Set into gear" tone="text-violet-300">
            <span>{STAT_LABEL[gem.stat]}</span> +{gem.bonus}
          </Row>
          <Row label="Setting from level">{gem.level}</Row>
        </>
      )}
      {wear && (
        <>
          <Row label="When worn" tone="text-amber-300">
            {bonusText(wear.bonus)
              .split(", ")
              .map((p, k) => (
                <span key={k}>
                  {k > 0 && ", "}
                  <span>{p}</span>
                </span>
              ))}
          </Row>
          <Row label="Wear from level" tone={wear.level > heroLevel ? "text-red-400" : "text-zinc-200"}>
            {wear.level}
          </Row>
          {isUnique(i.key) && <Row label="Rarity" tone="text-violet-300">unique</Row>}
        </>
      )}
      {sp && (
        <>
          <Row label="Teaches the spell" tone="text-violet-300">
            {sp.name}
          </Row>
          <Row label="Read from level" tone={sp.level > heroLevel ? "text-red-400" : "text-zinc-200"}>
            {sp.level}
          </Row>
          <Row label="Cost">{sp.cost}</Row>
          <Row label="Status">{known.includes(spell!) ? "you know it" : "not learned yet"}</Row>
        </>
      )}
      {i.description && <p className="pt-1.5 text-xs leading-relaxed text-zinc-400">{i.description}</p>}
    </Card>
  );
}
