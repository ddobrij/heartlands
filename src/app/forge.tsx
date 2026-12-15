"use client";

// Workshops: the Weaponsmith's Forge, the Tanner's and the Bowyer's (make and upgrade gear),
// and the gear list (wear / take off).

import { ALL_ORES } from "@/content/smithing";
import { useState } from "react";
import { ITEMS, type ItemDef, type ItemKey } from "@/content/items";
import { IMPROVE, CRAFTING, CRAFTS, GEAR, GEAR_KINDS, MATERIAL_NAME, SMITHING, type Craft, type GearKind } from "@/content/smithing";
import type { CharacterView } from "@/server/game/character-view";
import { arrowsFrom, forgeChance, gearLevel, gearName, gearPower, materialPower, upgradeChance, upgradedPower } from "@/server/game/smithing";
import { Act, AmountPicker, Divider, GearChooser, Menu } from "./ui";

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
  const [mode, setMode] = useState<Mode>({ kind: kinds[0] });
  const [picked, setChosen] = useState<Record<string, number>>({});
  const target = "repair" in mode ? mode.repair : "upgrade" in mode ? mode.upgrade : null;
  const making = "kind" in mode ? mode.kind : (target!.kind as GearKind);
  const kind: GearKind = making === "arrows" ? "bow" : making;
  const metalKind = GEAR[kind].metal;
  const metals = c.items
    .map((i) => ({ ...i, def: ITEMS[i.key as ItemKey] as ItemDef, power: materialPower(i.key as ItemKey, metalKind) }))
    .filter((i) => i.def && i.power !== null);
  // Only what is still in the bag: a material used up by the last piece drops out of the choice.
  const chosen = Object.fromEntries(
    Object.entries(picked).flatMap(([key, n]) => {
      const left = Math.min(n, metals.find((m) => m.key === key)?.quantity ?? 0);
      return left > 0 ? [[key, left]] : [];
    }),
  );

  const count = Object.values(chosen).reduce((a, b) => a + b, 0);
  const sum = metals.reduce((total, m) => total + (chosen[m.key] ?? 0) * (m.power ?? 0), 0);
  const power = gearPower(kind, sum);
  const upgradable = c.gear.filter((g) => !g.listed && GEAR[g.kind as GearKind]?.craft === craft && g.grade < IMPROVE.maxGrades);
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

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">{TITLE[craft]}</h2>
      <p className="text-zinc-500">
        Your {CRAFTS[craft].skillName}: {skill}
      </p>
      <p>
        {kinds.map((k, i) => (
          <span key={k}>
            {i > 0 && " · "}
            <Act onClick={() => pick({ kind: k })} disabled={"kind" in mode && mode.kind === k}>
              {GEAR[k].label}
            </Act>
          </span>
        ))}
        {craft === "carpentry" && (
          <>
            {" · "}
            <Act onClick={() => pick({ kind: "arrows" })} disabled={"kind" in mode && mode.kind === "arrows"}>
              Arrows
            </Act>
          </>
        )}
      </p>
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
      {"repair" in mode && (
        <p className="text-amber-400">
          Repairing: {mode.repair.name} {mode.repair.durability}/{mode.repair.maxDurability}
        </p>
      )}
      {"upgrade" in mode && (
        <p className="text-amber-400">
          Upgrading: {mode.upgrade.name} +{mode.upgrade.grade} ({GEAR[kind].stat} {mode.upgrade.power}, level {mode.upgrade.level})
        </p>
      )}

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

      {count > 0 && making === "arrows" && (
        <p className="text-zinc-300">
          {count} pieces → {arrowsFrom(sum)} arrows. Success chance {forgeChance(skill, count)}%. At most {CRAFTING.maxArrowsWood}{" "}
          pieces.
        </p>
      )}
      {count > 0 && "kind" in mode && making !== "arrows" && (
        <p className="text-zinc-300">
          {count} pieces → {gearName(kind, power)}: {GEAR[kind].stat} +{power}, level {gearLevel(power)}. Success chance{" "}
          {forgeChance(skill, count)}%. If it fails, the materials are lost.
          {GEAR[kind].needsArrows && " A bow shoots one arrow each round."}
        </p>
      )}
      {count > 0 && "upgrade" in mode && (
        <p className="text-zinc-300">
          {count} pieces → {GEAR[kind].stat} {mode.upgrade.power} → {upgradedPower(kind, mode.upgrade.power, sum)}, upgrade{" "}
          {mode.upgrade.grade + 1} of {IMPROVE.maxGrades}. Success chance {upgradeChance(skill, count, mode.upgrade.grade)}%. If it fails, the
          materials are lost but the piece is safe.
        </p>
      )}
      {count > 0 && "repair" in mode && (
        <p className="text-zinc-300">
          Restores {sum * SMITHING.repairPerPower} durability (up to {mode.repair.maxDurability}).
        </p>
      )}
      <Menu>
        {"kind" in mode ? (
          <Act onClick={() => onForge(making, chosen)} disabled={busy || count === 0}>
            » {CRAFTS[craft].verb}
          </Act>
        ) : "upgrade" in mode ? (
          <Act
            onClick={() => {
              onUpgrade(mode.upgrade.id, chosen);
              pick({ kind: kinds[0] });
            }}
            disabled={busy || count === 0}
          >
            » Upgrade
          </Act>
        ) : (
          <Act onClick={() => onRepair(mode.repair.id, chosen)} disabled={busy || count === 0}>
            » Repair
          </Act>
        )}
      </Menu>

      {upgradable.length > 0 && (
        <>
          <Divider />
          <p className="text-zinc-500">Upgrade gear (add more {MATERIAL_NAME[GEAR[upgradable[0].kind as GearKind].metal]}, up to {IMPROVE.maxGrades} times):</p>
          <GearChooser
            pieces={upgradable.map((g) => ({ id: g.id, text: `${g.title ? `«${g.title}» ` : ""}${g.name}${g.grade > 0 ? ` +${g.grade}` : ""} · power ${g.power}` }))}
            label="Upgrade"
            onPick={(id) => {
              const g = upgradable.find((x) => x.id === id);
              if (g) pick({ upgrade: g });
            }}
          />
        </>
      )}
      <p className="text-xs text-zinc-600">
        Success chance is {CRAFTS[craft].skillName} × {SMITHING.chanceFactor} / number of pieces (10–90%). More pieces make stronger gear
        and grow the skill faster, but fail more often.
      </p>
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
