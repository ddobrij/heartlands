"use client";

// Workshops: the Weaponsmith's Forge, the Tanner's and the Bowyer's (make and upgrade gear),
// and the gear list (wear / take off).

import { ALL_ORES } from "@/content/smithing";
import { useState, type ReactNode } from "react";
import { ITEMS, type ItemDef, type ItemKey } from "@/content/items";
import { IMPROVE, CRAFTING, CRAFTS, GEAR, GEAR_KINDS, MATERIAL_NAME, SMITHING, type Craft, type GearKind } from "@/content/smithing";
import type { CharacterView } from "@/server/game/character-view";
import { arrowsFrom, forgeChance, gearName, gearPower, growChance, madeLevel, materialPower, upgradeChance, upgradedPower } from "@/server/game/smithing";
import { Act, AmountPicker, Btn, Divider, GearChooser, WornHint } from "./ui";

type GearPiece = CharacterView["gear"][number];
type Mode = { kind: GearKind | "arrows" } | { repair: GearPiece } | { upgrade: GearPiece };

const TITLE: Record<Craft, string> = {
  smithing: "Weaponsmith's Forge",
  tailoring: "Tanner's Workshop",
  carpentry: "Bowyer's Workshop",
};

export function Forge({
  c,
  busy,
  onForge,
  onRepair,
  onSmelt,
  onUpgrade,
  craft = "smithing",
}: {
  c: CharacterView;
  busy: boolean;
  onForge: (kind: GearKind | "arrows", metals: Record<string, number>) => void;
  onRepair: (id: string, metals: Record<string, number>) => void;
  onSmelt: () => void;
  onUpgrade: (id: string, metals: Record<string, number>) => void;
  craft?: Craft;
}) {
  const kinds = GEAR_KINDS.filter((k) => GEAR[k].craft === craft);
  // Forged and sewn gear grows by its own recipe (up to growGrades); bows and staves take any wood (up to maxGrades).
  const grows = !IMPROVE.upgradeCrafts.includes(craft);
  const canUpgrade = (g: GearPiece) =>
    !g.listed && GEAR[g.kind as GearKind]?.craft === craft && (grows ? !!g.recipe && g.grade < IMPROVE.growGrades : g.grade < IMPROVE.maxGrades);
  const [chosenMode, setMode] = useState<Mode>({ kind: kinds[0] });
  const [picked, setChosen] = useState<Record<string, number>>({});
  // The piece being upgraded stays chosen after each try, read fresh from the hero (its new grade),
  // so "+1 material → Upgrade" can be repeated; it lets go once the piece is gone, worn or fully upgraded.
  const mode: Mode = (() => {
    if (!("upgrade" in chosenMode)) return chosenMode;
    const g = c.gear.find((x) => x.id === chosenMode.upgrade.id);
    return g && !g.equipped && canUpgrade(g) ? { upgrade: g } : { kind: kinds[0] };
  })();
  const target = "repair" in mode ? mode.repair : "upgrade" in mode ? mode.upgrade : null;
  const making = "kind" in mode ? mode.kind : (target!.kind as GearKind);
  const kind: GearKind = making === "arrows" ? "bow" : making;
  const metalKind = GEAR[kind].metal;
  const metals = c.items
    .map((i) => ({ ...i, def: ITEMS[i.key as ItemKey] as ItemDef, power: materialPower(i.key as ItemKey, metalKind) }))
    .filter((i) => i.def && i.power !== null);
  // Only what is still in the bag: a material used up by the last piece drops out of the choice.
  const recipe = "upgrade" in mode && grows ? (mode.upgrade.recipe ?? {}) : null;
  const have = (key: string) => c.items.find((i) => i.key === key)?.quantity ?? 0;
  const missing = recipe ? Object.entries(recipe).filter(([k, n]) => have(k) < (n ?? 0)) : [];
  const chosen = recipe ? (recipe as Record<string, number>) : Object.fromEntries(
    Object.entries(picked).flatMap(([key, n]) => {
      const left = Math.min(n, metals.find((m) => m.key === key)?.quantity ?? 0);
      return left > 0 ? [[key, left]] : [];
    }),
  );

  const count = Object.values(chosen).reduce((a, b) => a + b, 0);
  const sum = metals.reduce((total, m) => total + (chosen[m.key] ?? 0) * (m.power ?? 0), 0);
  const power = gearPower(kind, sum);
  const ofCraft = c.gear.filter(canUpgrade);
  const upgradable = ofCraft.filter((g) => !g.equipped);
  const skill = c.skills[craft];

  function pick(next: Mode) {
    setMode(next);
    setChosen({});
  }
  function change(key: string, delta: number, have: number) {
    const n = Math.max(0, Math.min(have, (chosen[key] ?? 0) + delta));
    if (delta > 0 && count >= SMITHING.maxMetals) return;
    setChosen({ ...chosen, [key]: n });
  }

  const chance =
    count === 0
      ? null
      : "upgrade" in mode
        ? grows
          ? growChance(skill, count, mode.upgrade.grade)
          : upgradeChance(skill, count)
        : "repair" in mode
          ? null
          : forgeChance(skill, count);
  const action =
    "kind" in mode
      ? { icon: VERB_ICON[craft], text: CRAFTS[craft].verb, run: () => onForge(making, chosen) }
      : "upgrade" in mode
        ? {
            icon: "⬆",
            text: "Upgrade",
            run: () => {
              onUpgrade(mode.upgrade.id, chosen);
            },
          }
        : { icon: "🛠", text: "Repair", run: () => onRepair(mode.repair.id, chosen) };

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">{TITLE[craft]}</h2>
      <p className="text-zinc-500">
        Your {CRAFTS[craft].skillName}: {skill}
      </p>

      {/* What to make: one tab per kind of gear. */}
      <div className="flex flex-wrap gap-2" role="tablist">
        {kinds.map((k) => (
          <Tab key={k} on={"kind" in mode && mode.kind === k} onClick={() => pick({ kind: k })}>
            {GEAR[k].label}
          </Tab>
        ))}
        {craft === "carpentry" && (
          <Tab on={"kind" in mode && mode.kind === "arrows"} onClick={() => pick({ kind: "arrows" })}>
            Arrows
          </Tab>
        )}
      </div>

      {craft === "smithing" && (
        <p className="text-xs text-zinc-500">
          Adamant Ingot: one of each of the {ALL_ORES.length} ores, Smithing {SMITHING.adamantSkill}+. Power 30, fits blades and armour.{" "}
          {(() => {
            const missing = ALL_ORES.filter((k) => !c.items.some((i) => i.key === k && i.quantity > 0)).length;
            return missing > 0 ? (
              <span>({missing} ores missing)</span>
            ) : (
              <Act onClick={onSmelt} disabled={busy || skill < SMITHING.adamantSkill}>
                » smelt
              </Act>
            );
          })()}
        </p>
      )}

      {/* Upgrading or repairing a piece: say so plainly, with a way back. */}
      {target && (
        <div className="flex items-start justify-between gap-2 rounded-lg border border-amber-600/70 bg-amber-950/40 px-3 py-2">
          <p className="text-amber-300">
            {"upgrade" in mode
              ? `Upgrading: ${mode.upgrade.name} +${mode.upgrade.grade} (${GEAR[kind].stat} ${mode.upgrade.power}, level ${mode.upgrade.level})`
              : "repair" in mode
                ? `Repairing: ${mode.repair.name} ${mode.repair.durability}/${mode.repair.maxDurability}`
                : null}
          </p>
          <button
            type="button"
            onClick={() => pick({ kind: kinds[0] })}
            className="shrink-0 rounded border border-zinc-600 px-2 py-0.5 text-sm text-zinc-300 hover:border-zinc-400"
          >
            ✕ Cancel
          </button>
        </div>
      )}

      {recipe ? (
        <p className="text-zinc-400">
          An upgrade takes the same again:{" "}
          {Object.entries(recipe)
            .map(([k, n]) => `${n} ${ITEMS[k as ItemKey]?.name ?? k} (you have ${have(k)})`)
            .join(", ")}
          .
        </p>
      ) : (
      <>
      <p className="text-zinc-400">
        {making === "arrows" ? "Arrows" : GEAR[kind].label} {making === "arrows" ? "are" : "is"} made of {MATERIAL_NAME[metalKind]}. Choose what to use:
      </p>
      {metals.length === 0 && (
        <p className="text-zinc-500">
          No {MATERIAL_NAME[metalKind]} in your bag.{" "}
          {metalKind === "hide" ? "Animals and monsters drop them." : metalKind === "wood" ? "Chop trees in forests and woods." : "Mine ore in the Fivecoin Mine, The Pit, Irondeep or the Starfall Mine."}
        </p>
      )}
      <AmountPicker
        options={metals.map((m) => ({ key: m.key, label: `${m.name} (power ${m.power}, you have ${m.quantity})`, max: m.quantity }))}
        chosen={chosen}
        onChange={(key, n) => change(key, n - (chosen[key] ?? 0), metals.find((m) => m.key === key)?.quantity ?? 0)}
      />
      </>
      )}

      {/* What you will get, the odds, and the one big button. */}
      <div className="flex flex-col gap-2 rounded-lg border border-zinc-700 bg-zinc-900/60 p-3">
        {count === 0 ? (
          <p className="text-sm text-zinc-500">Add materials with + first.</p>
        ) : (
          <>
            {making === "arrows" && (
              <p className="text-zinc-200">
                {count} pieces → {arrowsFrom(sum)} arrows. Success chance {forgeChance(skill, count)}%. At most {CRAFTING.maxArrowsWood}{" "}
                pieces.
              </p>
            )}
            {"kind" in mode && making !== "arrows" && (
              <p className="text-zinc-200">
                {count} pieces → {gearName(kind, power)}: {GEAR[kind].stat} +{power}, level {madeLevel(kind, power)}. Success chance{" "}
                {forgeChance(skill, count)}%. If it fails, the materials are lost.
                {GEAR[kind].needsArrows && " A bow shoots one arrow each round."}
              </p>
            )}
            {"upgrade" in mode && grows && (
              <p className="text-zinc-200">
                {GEAR[kind].stat} {mode.upgrade.power} → {mode.upgrade.power + (mode.upgrade.basePower ?? 0)}, level {mode.upgrade.level} →{" "}
                {mode.upgrade.level + madeLevel(kind, mode.upgrade.power + (mode.upgrade.basePower ?? 0)) - madeLevel(kind, mode.upgrade.power)}, upgrade {mode.upgrade.grade + 1} of {IMPROVE.growGrades}. Success chance{" "}
                {chance}%: the first as making it, each next 35% lower. If it fails, the materials are lost but the piece is safe.
              </p>
            )}
            {missing.length > 0 && (
              <p className="text-red-300">{`Missing: ${missing.map(([k, n]) => `${(n ?? 0) - have(k)} ${ITEMS[k as ItemKey]?.name ?? k}`).join(", ")}.`}</p>
            )}
            {"upgrade" in mode && !grows && (
              <p className="text-zinc-200">
                {count} pieces → {GEAR[kind].stat} {mode.upgrade.power} → {upgradedPower(kind, mode.upgrade.power, sum)}, upgrade{" "}
                {mode.upgrade.grade + 1} of {IMPROVE.maxGrades}. Success chance {upgradeChance(skill, count)}%. If it fails, the
                materials are lost but the piece is safe.
              </p>
            )}
            {"repair" in mode && (
              <p className="text-zinc-200">
                Restores {sum * SMITHING.repairPerPower} durability (up to {mode.repair.maxDurability}).
              </p>
            )}
            {chance !== null && <ChanceBar pct={chance} />}
          </>
        )}
        <Btn onClick={action.run} disabled={busy || count === 0 || missing.length > 0} tone={"kind" in mode ? "gold" : "go"} className="w-full py-3 text-lg">
          <span aria-hidden>{action.icon}</span> <span>{action.text}</span>
        </Btn>
      </div>

      {ofCraft.length > 0 && !("upgrade" in mode) && (
        <>
          <Divider />
          <p className="font-bold text-zinc-300">
            <span aria-hidden>⬆</span> <span>Upgrade gear</span>
          </p>
          <p className="text-zinc-500">
            {grows
              ? `Upgrade gear: the same materials again add its base power and level again, up to ${IMPROVE.growGrades} times. Only gear made from now on keeps its recipe.`
              : `Upgrade gear (add more ${MATERIAL_NAME[GEAR[ofCraft[0].kind as GearKind].metal]}, up to ${IMPROVE.maxGrades} times):`}
          </p>
          <WornHint />
          <GearChooser
            pieces={upgradable.map((g) => ({ id: g.id, text: `${g.title ? `«${g.title}» ` : ""}${g.name}${g.grade > 0 ? ` +${g.grade}` : ""} · power ${g.power}` }))}
            label="Choose"
            onPick={(id) => {
              const g = upgradable.find((x) => x.id === id);
              if (g) pick({ upgrade: g });
            }}
          />
        </>
      )}
      <p className="text-xs text-zinc-600">
        Success chance is {CRAFTS[craft].skillName} / number of pieces (10–90%). More pieces make stronger gear
        and grow the skill faster, but fail more often.
      </p>
    </div>
  );
}

const VERB_ICON: Record<Craft, string> = { smithing: "🔨", tailoring: "🧵", carpentry: "🪚" };

/** A tab: the chosen one glows gold, the rest are quiet outlines. */
function Tab({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={on}
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
        on ? "border-amber-400 bg-amber-900/60 font-bold text-amber-100 shadow-[0_0_10px_rgba(251,191,36,0.25)]" : "border-zinc-600 text-zinc-300 hover:border-sky-500 hover:text-sky-200"
      }`}
    >
      {children}
    </button>
  );
}

/** Success odds as a bar: red when risky, amber in between, green when safe. */
function ChanceBar({ pct }: { pct: number }) {
  const color = pct >= 60 ? "bg-emerald-500" : pct >= 30 ? "bg-amber-400" : "bg-rose-500";
  return (
    <div className="flex items-center gap-2" aria-hidden>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-800">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(3, Math.min(100, pct))}%` }} />
      </div>
      <span className="w-10 text-right text-sm font-bold text-zinc-200">{pct}%</span>
    </div>
  );
}

export function GearList({
  c,
  busy,
  onWear,
  onTakeOff,
}: {
  c: CharacterView;
  busy: boolean;
  onWear: (id: string) => void;
  onTakeOff: (id: string) => void;
}) {
  const own = c.gear.filter((g) => !g.listed);
  if (own.length === 0) return <p className="text-zinc-500">No gear yet. Forge it at the Weaponsmith&apos;s Forge.</p>;
  return (
    <div className="flex flex-col gap-2">
      {own.map((g) => {
        const kind = g.kind as GearKind;
        const broken = g.durability <= 0;
        return (
          <div key={g.id}>
            <p>
              {g.name}{" "}
              <span className="text-zinc-500">
                {GEAR[kind]?.stat} +{g.power} · level {g.level}
              </span>
              {g.equipped && <span className="text-emerald-400"> worn</span>}
              {g.listed && <span className="text-amber-400"> on the market</span>}
              {broken && <span className="text-red-400"> broken</span>}
            </p>
            <p className="text-xs text-zinc-500">
              Forged by {g.maker} from {g.metals}.
            </p>
            {g.listed ? null : g.equipped ? (
              <Act onClick={() => onTakeOff(g.id)} disabled={busy}>
                » Take off
              </Act>
            ) : (
              <Act onClick={() => onWear(g.id)} disabled={busy || broken || g.level > c.level}>
                » Wear{g.level > c.level && ` (from level ${g.level})`}
              </Act>
            )}
          </div>
        );
      })}
    </div>
  );
}
