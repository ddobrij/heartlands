"use client";

// The inventory: everything you carry in one list. Filter by group, search
// by name, tick several things and apply one action to all of them.

import { useState, type ReactNode } from "react";
import { GEAR, type GearKind } from "@/content/smithing";
import type { CharacterView } from "@/server/game/character-view";
import { Act, Btn, Icon } from "./ui";
import { GEAR_ICON, itemIcon, type IconRef } from "@/content/icons";
import { ITEMS, type ItemDef } from "@/content/items";
import { SPELLS, scrollSpell } from "@/content/spells";
import { ARTIFACT_SLOTS } from "@/content/jewels";
import { bonusText, isUnique, wornStats } from "@/server/game/jewels";
import { foodOf, foodText } from "@/content/food";
import { GEAR_KEY, itemKind } from "@/content/item-kinds";
import { KindChips, type KindChoice } from "./kind-filter";
import { BagMeter } from "./bag-meter";
import { useNameMatch } from "./translator";
import { GearDetails, ItemDetails, METAL_TONE } from "./item-details";
import { STAT_LABEL } from "@/content/jewels";

type Group = KindChoice;
type Action = "wear" | "takeoff" | "drop";

type Row = { id: string; group: Exclude<Group, "all">; name: string; line: ReactNode; note: string; gear: boolean; color?: string; icon: IconRef; details: (close: () => void) => ReactNode };

/** Herbs green, wood brown, metals red, gems violet. */
export function materialColor(key: string) {
  const def = (ITEMS as Record<string, ItemDef>)[key];
  if (!def) return "";
  if (def.herb) return "text-emerald-400";
  if (def.wood) return "text-amber-600";
  if (def.metal) return "text-red-400";
  if (def.gem) return "text-violet-400";
  return "";
}

export function Inventory({
  c,
  busy,
  messages,
  act,
}: {
  c: CharacterView;
  busy: boolean;
  messages: ReactNode;
  act: (url: string, body?: unknown) => Promise<boolean>;
}) {
  const [group, setGroup] = useState<Group>("all");
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [action, setAction] = useState<Action>("wear");
  const [sure, setSure] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const matches = useNameMatch();

  const rows: Row[] = [
    // Gear on sale lives at the market, not in the bag.
    ...c.gear.filter((g) => !g.listed).map((g) => {
      const broken = g.durability <= 0;
      return {
        id: `g:${g.id}`,
        group: "gear" as const,
        icon: { name: GEAR_ICON[g.kind] ?? "broadsword", tint: broken ? "text-red-400" : g.equipped ? "text-emerald-300" : "text-zinc-300" },
        name: (g.title ? `«${g.title}» ` : "") + g.name + (g.grade ? ` +${g.grade}` : "") + (g.tempered ? ` (tempered ${g.tempered})` : ""),
        gear: true,
        line: (
          <>
            <span className="text-zinc-500">
              {GEAR[g.kind as GearKind]?.stat} +{g.power} · level {g.level}
            </span>
            {g.equipped && <span className="text-emerald-400"> worn</span>}
            {broken && <span className="text-red-400"> broken</span>}
            {g.level > c.level && <span className="text-zinc-500"> (from level {g.level})</span>}
            {g.gems.length > 0 && <span className="text-violet-400"> ◆ {g.gems.map((x) => x.name).join(", ")}</span>}
            {g.poison > 0 && <span className="text-lime-400"> ☠ poison {g.poison}</span>}
          </>
        ),
        details: (close: () => void) => <GearDetails g={g} heroLevel={c.level} onClose={close} />,
        note: `${g.metals.startsWith("Found on") ? g.metals : `Made by ${g.maker} from ${g.metals}`}.${g.signedBy ? ` Signed by ${g.signedBy}.` : ""}${g.gemmedBy ? ` Stones set by ${g.gemmedBy}.` : ""}`,
      };
    }),
    ...c.items.map((i) => ({
      id: `i:${i.key}`,
      icon: itemIcon(i.key),
      group: itemKind(i.key),
      name: i.name,
      gear: false,
      color: materialColor(i.key),
      line: (
        <>
          <span className="text-zinc-500">×{i.quantity} · {i.price} gold each at the pawnshop</span>
          {(ITEMS as Record<string, ItemDef>)[i.key]?.metal && <MetalTag m={(ITEMS as Record<string, ItemDef>)[i.key].metal!} />}
          {scrollSpell(i.key) && (
            <>
              {" "}
              {c.spells.includes(scrollSpell(i.key)!) ? (
                <span className="text-zinc-500">· you know it</span>
              ) : (
                <Act onClick={() => act("/api/scroll", { item: i.key })} disabled={busy || SPELLS[scrollSpell(i.key)!].level > c.level}>
                  read
                </Act>
              )}
            </>
          )}
          {foodOf(i.key) && <EatLink item={i.key} have={i.quantity} busy={busy} act={act} />}
          {wornStats(i.key) && (
            <>
              {" "}
              <span className="text-zinc-500">
                · <span>{`level ${wornStats(i.key)!.level}:`}</span> <Bonus text={bonusText(wornStats(i.key)!.bonus)} />
                {isUnique(i.key) && <span className="text-violet-300"> · unique</span>}
              </span>{" "}
              <Act onClick={() => act("/api/artifact", { action: "wear", item: i.key })} disabled={busy || wornStats(i.key)!.level > c.level}>
                wear
              </Act>
            </>
          )}
        </>
      ),
      note: i.description,
      details: (close: () => void) => <ItemDetails i={i} known={c.spells} heroLevel={c.level} onClose={close} />,
    })),
  ];
  const q = search.trim().toLowerCase();
  const shown = rows.filter((r) => (group === "all" || r.group === group) && matches(r.name, q));
  const chosen = rows.filter((r) => picked.has(r.id));
  const allShownPicked = shown.length > 0 && shown.every((r) => picked.has(r.id));

  function toggle(id: string) {
    setSure(false);
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function pickAll() {
    setSure(false);
    setPicked(allShownPicked ? new Set() : new Set(shown.map((r) => r.id)));
  }
  async function apply() {
    if (action === "drop" && !sure) {
      setSure(true);
      return;
    }
    const gear = chosen.filter((r) => r.gear).map((r) => r.id.slice(2));
    const items = chosen.filter((r) => !r.gear).map((r) => r.id.slice(2));
    if (await act("/api/bag", { action, gear, items })) setPicked(new Set());
    setSure(false);
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">Inventory</h2>
      <BagMeter bag={c.bag} />
      <Worn c={c} busy={busy} act={act} />
      <KindChips
        keys={rows.map((r) => (r.gear ? GEAR_KEY : r.id.slice(2)))}
        extra={c.elixirs.length > 0 ? ["potion"] : []}
        value={group}
        onChange={setGroup}
      />

      {(group === "potion" || group === "all") && c.elixirs.length > 0 && (
        <div className="flex flex-col gap-1">
          {c.elixirs
            .filter((e) => matches(e.name, q))
            .map((e) => (
              <p key={e.id}>
                🧪 {e.name} <span className="text-zinc-500">×{e.quantity}</span>{" "}
                {e.poison > 0 ? (
                  <span className="text-zinc-500">throw it in a fight</span>
                ) : (
                  <Act onClick={() => act("/api/elixir", { id: e.id, action: "drink" })} disabled={busy}>
                    drink
                  </Act>
                )}{" "}
                ·{" "}
                <Act onClick={() => act("/api/elixir", { id: e.id, action: "drop" })} disabled={busy}>
                  pour out
                </Act>
              </p>
            ))}
        </div>
      )}
      {shown.length === 0 && !(group === "potion" && c.elixirs.length > 0) && (
        <p className="text-zinc-500">
          {group === "potion" ? "No elixirs yet. Brew them at the Alchemist's Lab." : q ? "Nothing with that name." : "Nothing here yet."}
        </p>
      )}
      <div className="flex flex-col gap-2">
        {shown.map((r) => (
          <div key={r.id} className="flex items-start gap-2">
            <input
              type="checkbox"
              aria-label={`Select ${r.name}`}
              className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-sky-500"
              checked={picked.has(r.id)}
              onChange={() => toggle(r.id)}
            />
            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setOpened(opened === r.id ? null : r.id)}
                aria-expanded={opened === r.id}
                className="text-left decoration-dotted underline-offset-4 hover:underline"
              >
                <Icon name={r.icon.name} size="1.5em" className={`mr-1.5 ${r.icon.tint}`} />
                <span className={r.color}>{r.name}</span>
                <span className="ml-1 text-xs text-zinc-600">{opened === r.id ? "▴" : "▾"}</span>
              </button>{" "}
              {r.line}
              {opened === r.id ? r.details(() => setOpened(null)) : <p className="text-xs text-zinc-500">{r.note}</p>}
            </div>
          </div>
        ))}
      </div>

      {messages}

      {rows.length > 0 && (
        <div className="flex flex-col gap-2 rounded border border-zinc-800 p-2">
          <div className="flex gap-2">
            <select
              value={action}
              onChange={(e) => {
                setAction(e.target.value as Action);
                setSure(false);
              }}
              className="flex-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1"
            >
              <option value="wear">Wear</option>
              <option value="takeoff">Take off</option>
              <option value="drop">Throw away</option>
            </select>
            <Btn onClick={apply} disabled={busy || chosen.length === 0} tone={sure ? "danger" : undefined} className="px-4 py-1">
              {sure ? `Throw away ${chosen.length}?` : `Apply (${chosen.length})`}
            </Btn>
          </div>
          {sure && <p className="text-xs text-red-400">Thrown things are gone for good. Press again to confirm.</p>}
          <button type="button" onClick={pickAll} className="text-left text-sky-400 hover:underline">
            {allShownPicked ? "Unselect all" : "Select all"}
          </button>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name"
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1"
          />
        </div>
      )}
    </div>
  );
}

/** "· Attack +4" after an ore: red for blades, blue for armour. */
function MetalTag({ m }: { m: NonNullable<ItemDef["metal"]> }) {
  return (
    <span className={METAL_TONE[m.kind]}>
      {" "}
      · <span>{m.kind === "any" ? "Attack and defense" : STAT_LABEL[m.kind]}</span> +{m.power}
    </span>
  );
}

const SLOT_LABEL: Record<string, string> = { art1: "Artifact 1:", art2: "Artifact 2:", art3: "Artifact 3:" };

/** "Strength +15, Life +20" with each part on its own, so each is translated. */
function Bonus({ text }: { text: string }) {
  const parts = text.split(", ");
  return (
    <>
      {parts.map((p, i) => (
        <span key={p}>
          {i > 0 && ", "}
          <span>{p}</span>
        </span>
      ))}
    </>
  );
}

/** "eat" for herbs and nuts: one, or several at once. */
function EatLink({ item, have, busy, act }: { item: string; have: number; busy: boolean; act: (url: string, body?: unknown) => Promise<boolean> }) {
  const [n, setN] = useState("");
  const food = foodOf(item)!;
  const count = Math.min(have, Math.max(1, Number(n || 1)));
  return (
    <span className="ml-1 text-xs">
      <span className="text-zinc-500">Eat: {foodText(food)} each.</span>{" "}
      <input
        inputMode="numeric"
        className="w-12 border border-zinc-700 bg-zinc-900 px-1 text-zinc-100 placeholder:text-zinc-600"
        value={n}
        placeholder="1"
        onChange={(e) => setN(e.target.value.replace(/\D/g, "").slice(0, 3))}
      />{" "}
      <Act onClick={async () => (await act("/api/eat", { item, quantity: count })) && setN("")} disabled={busy}>
        eat
      </Act>
    </span>
  );
}

/** The three artifact slots: rings, bracelets, amulets or gems. */
function Worn({ c, busy, act }: { c: CharacterView; busy: boolean; act: (url: string, body?: unknown) => Promise<boolean> }) {
  return (
    <div className="rounded border border-zinc-800 px-2 py-1 text-sm">
      {ARTIFACT_SLOTS.map((slot) => {
        const key = c.worn[slot];
        const w = key ? wornStats(key) : null;
        return (
          <p key={slot}>
            <span className="text-zinc-500">{SLOT_LABEL[slot]}</span>{" "}
            {key && w ? (
              <>
                <span className="text-amber-300">{(ITEMS as Record<string, ItemDef>)[key]?.name}</span>{" "}
                <span className="text-zinc-500">
                  <Bonus text={bonusText(w.bonus)} />
                </span>{" "}
                <Act onClick={() => act("/api/artifact", { action: "remove", slot })} disabled={busy}>
                  take off
                </Act>
              </>
            ) : (
              <span className="text-zinc-600">—</span>
            )}
          </p>
        );
      })}
    </div>
  );
}
