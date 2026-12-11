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

type Group = "all" | "gear" | "artifact" | "ingredient" | "potion" | "scroll";
const GROUPS: [Group, string][] = [
  ["all", "All"],
  ["gear", "Gear"],
  ["artifact", "Artifacts"],
  ["ingredient", "Ingredients"],
  ["potion", "Potions"],
  ["scroll", "Scrolls"],
];
type Action = "wear" | "takeoff" | "drop" | "rename";

type Row = { id: string; group: Exclude<Group, "all">; name: string; line: ReactNode; note: string; gear: boolean; color?: string; icon: IconRef };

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
  const [title, setTitle] = useState("");

  const rows: Row[] = [
    ...c.gear.map((g) => {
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
            {g.listed && <span className="text-amber-400"> on the market</span>}
            {broken && <span className="text-red-400"> broken</span>}
            {g.level > c.level && <span className="text-zinc-500"> (from level {g.level})</span>}
            {g.gems.length > 0 && <span className="text-violet-400"> ◆ {g.gems.map((x) => x.name).join(", ")}</span>}
            {g.poison > 0 && <span className="text-lime-400"> ☠ poison {g.poison}</span>}
          </>
        ),
        note: `${g.metals.startsWith("Found on") ? g.metals : `Made by ${g.maker} from ${g.metals}`}.${g.signedBy ? ` Signed by ${g.signedBy}.` : ""}${g.gemmedBy ? ` Stones set by ${g.gemmedBy}.` : ""}`,
      };
    }),
    ...c.items.map((i) => ({
      id: `i:${i.key}`,
      icon: itemIcon(i.key),
      group: i.group as Row["group"],
      name: i.name,
      gear: false,
      color: materialColor(i.key),
      line: (
        <>
          <span className="text-zinc-500">×{i.quantity} · {i.price} gold each at the pawnshop</span>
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
    })),
  ];
  const q = search.trim().toLowerCase();
  const shown = rows.filter((r) => (group === "all" || r.group === group) && (!q || r.name.toLowerCase().includes(q)));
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
    if (action === "rename") {
      if (gear.length === 1 && (await act("/api/gear", { action: "rename", id: gear[0], title }))) {
        setPicked(new Set());
        setTitle("");
      }
      return;
    }
    if (await act("/api/bag", { action, gear, items })) setPicked(new Set());
    setSure(false);
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">Inventory</h2>
      <p className={`text-sm ${c.bag.used >= c.bag.size ? "text-red-400" : "text-zinc-500"}`}>
        Bag: {c.bag.used} / {c.bag.size} places
      </p>
      <Worn c={c} busy={busy} act={act} />
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {GROUPS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setGroup(key)}
            className={key === group ? "font-bold text-amber-300 underline" : "text-sky-400 hover:underline"}
          >
            {label}
          </button>
        ))}
      </div>

      {(group === "potion" || group === "all") && c.elixirs.length > 0 && (
        <div className="flex flex-col gap-1">
          {c.elixirs
            .filter((e) => !q || e.name.toLowerCase().includes(q))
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
          <label key={r.id} className="flex cursor-pointer items-start gap-2">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-sky-500" checked={picked.has(r.id)} onChange={() => toggle(r.id)} />
            <span>
              <Icon name={r.icon.name} size="1.5em" className={`mr-1.5 ${r.icon.tint}`} />
              <span className={r.color}>{r.name}</span> {r.line}
              <br />
              <span className="text-xs text-zinc-500">{r.note}</span>
            </span>
          </label>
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
              <option value="rename">Name it</option>
            </select>
            <Btn onClick={apply} disabled={busy || chosen.length === 0} tone={sure ? "danger" : undefined} className="px-4 py-1">
              {sure ? `Throw away ${chosen.length}?` : `Apply (${chosen.length})`}
            </Btn>
          </div>
          {sure && <p className="text-xs text-red-400">Thrown things are gone for good. Press again to confirm.</p>}
          {action === "rename" && (
            <>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={24}
                placeholder="A name for one piece of gear (empty = no name)"
                className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1"
              />
              <p className="text-xs text-zinc-500">Pick one piece of gear. The name stays through upgrades.</p>
            </>
          )}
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
