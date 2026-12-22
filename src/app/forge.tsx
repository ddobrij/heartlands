"use client";

// The Weaponsmith's Forge, the Tanner's and the Bowyer's (make and upgrade gear; the look of each is
// in workshop.tsx), and the gear list (wear / take off).

import { useState, type ReactNode } from "react";
import { GEAR_ICON } from "@/content/icons";
import { ITEMS, type ItemKey } from "@/content/items";
import { STAT_LABEL } from "@/content/jewels";
import { ALL_ORES, IMPROVE, CRAFTING, CRAFTS, GEAR, GEAR_KINDS, MATERIAL_NAME, SMITHING, type Craft, type GearKind } from "@/content/smithing";
import type { CharacterView } from "@/server/game/character-view";
import { arrowsFrom, forgeChance, gearName, gearPower, growChance, grownPower, madeLevel, materialPower } from "@/server/game/smithing";
import { buildingName, cityOf } from "@/server/game/world";
import { Act, WornHint } from "./ui";
import { Bench, Do, Empty, Heading, InHand, Materials, Outcome, Part, Pic, Rack, Small, Tabs, Tray, Workshop, useAnswer, useLaid } from "./workshop";

type GearPiece = CharacterView["gear"][number];
type Making = GearKind | "arrows";

/** The three workshops where gear is made: their words and their tools. */
const ROOM: Record<Craft, { words: string; bench: string; empty: string; tool: string }> = {
  smithing: {
    words: "The coals breathe under the bellows. Iron rings on iron, sparks die on the stone floor, and the water in the trough is never still.",
    bench: "On the anvil",
    empty: "The anvil is bare. Tap a metal above.",
    tool: "anvil",
  },
  tailoring: {
    words: "Hides hang from the beams, waxed thread lies in coils. It smells of oak bark and smoke, and the knife goes through leather without a sound.",
    bench: "On the cutting table",
    empty: "The cutting table is clear. Tap a pelt above.",
    tool: "sewing-needle",
  },
  carpentry: {
    words: "Morning light falls through the side window onto fresh shavings. The plank smells of resin, and the master listens to the wood before the first cut.",
    bench: "On the workbench",
    empty: "The workbench is swept clean. Tap some wood above.",
    tool: "hand-saw",
  },
};

export function Forge({
  c,
  busy,
  messages,
  onForge,
  onSmelt,
  onUpgrade,
  craft = "smithing",
}: {
  c: CharacterView;
  busy: boolean;
  messages: ReactNode;
  onForge: (kind: Making, metals: Record<string, number>) => void;
  onSmelt: () => void;
  onUpgrade: (id: string, metals: Record<string, number>) => void;
  craft?: Craft;
}) {
  const kinds = GEAR_KINDS.filter((k) => GEAR[k].craft === craft);
  const [tab, setTab] = useState<Making | "upgrade">(kinds[0]);
  const [upgradeId, setUpgradeId] = useState<string | null>(null);
  const { setAt, here } = useAnswer(busy, messages);

  // Every made piece (forged, sewn, carved) grows with any materials of its kind, up to growGrades.
  const upgradable = c.gear.filter((g) => !g.listed && !g.equipped && GEAR[g.kind as GearKind]?.craft === craft && !!g.recipe && g.grade < IMPROVE.growGrades);
  // The piece being upgraded stays chosen after each try, read fresh from the hero (its new grade),
  // so "+1 material → Upgrade" can be repeated; it lets go once the piece is gone, worn or fully upgraded.
  const piece = tab === "upgrade" ? (upgradable.find((g) => g.id === upgradeId) ?? null) : null;
  const making: Making = tab !== "upgrade" ? tab : ((piece?.kind as GearKind | undefined) ?? kinds[0]);
  const kind: GearKind = making === "arrows" ? "bow" : making;
  const material = GEAR[kind].metal;
  const things = c.items.filter((i) => ITEMS[i.key as ItemKey] && materialPower(i.key as ItemKey, material) !== null);
  const powerOf = (key: string) => materialPower(key as ItemKey, material) ?? 0;
  const limit = making === "arrows" ? CRAFTING.maxArrowsWood : SMITHING.maxMetals;
  const bench = useLaid(things, limit);
  const { laid, count } = bench;
  const sum = Object.entries(laid).reduce((total, [key, n]) => total + n * powerOf(key), 0);
  const skill = c.skills[craft];
  const room = ROOM[craft];

  const tabs: [Making | "upgrade", string, string][] = [
    ...kinds.map((k): [Making, string, string] => [k, GEAR_ICON[k], GEAR[k].label]),
    ...(craft === "carpentry" ? [["arrows", "arrow-cluster", "Arrows"] as [Making, string, string]] : []),
    ["upgrade", room.tool, "Upgrade"],
  ];
  const go = (next: Making | "upgrade") => {
    setTab(next);
    setAt(null);
    // Materials already chosen stay for an upgrade: only those of the piece's kind count.
    if (next !== "upgrade") bench.clear();
  };

  return (
    <Workshop master={craft} name={buildingName(CRAFTS[craft].building, cityOf(c))} words={room.words} skills={[[CRAFTS[craft].skillName, skill]]}>
      <Tabs tabs={tabs} tab={tab} onTab={go} />

      {tab === "upgrade" && (
        <section className="flex flex-col gap-3">
          <Heading
            title="Upgrade gear"
            note={`Upgrade gear with any ${MATERIAL_NAME[material]}: they add the power they would give a new piece, and the level follows the power, up to ${IMPROVE.growGrades} times. Only gear made at a workshop can be upgraded.`}
          />
          {!piece && (
            <>
              <WornHint />
              {upgradable.length === 0 ? (
                <Empty>Nothing to upgrade in your bag.</Empty>
              ) : (
                <Rack
                  pieces={upgradable.map((g) => ({
                    id: g.id,
                    kind: g.kind,
                    name: `${g.title ? `«${g.title}» ` : ""}${g.name}${g.grade > 0 ? ` +${g.grade}` : ""}`,
                    notes: [`power ${g.power}`, `level ${g.level}`],
                  }))}
                  onPick={(id) => {
                    setUpgradeId(id);
                    setAt(null);
                  }}
                />
              )}
              {here("bench")}
            </>
          )}
          {piece && (
            <InHand
              name={`${piece.title ? `«${piece.title}» ` : ""}${piece.name}${piece.grade > 0 ? ` +${piece.grade}` : ""}`}
              level={piece.level}
              note={`${STAT_LABEL[GEAR[kind].stat]} +${piece.power}`}
              onChange={() => {
                setUpgradeId(null);
                setAt(null);
              }}
            />
          )}
        </section>
      )}

      {(tab !== "upgrade" || piece) && (
        <section className="flex flex-col gap-3">
          <Heading
            title={making === "arrows" ? "Arrows" : GEAR[kind].label}
            note={`${making === "arrows" ? "Arrows are" : `${GEAR[kind].label} is`} made of ${MATERIAL_NAME[material]}. Choose what to use:`}
          />
          {things.length === 0 ? (
            <Empty>
              {`No ${MATERIAL_NAME[material]} in your bag. ${
                material === "hide" ? "Animals and monsters drop them." : material === "wood" ? "Chop trees in forests and woods." : "Mine ore in the Fivecoin Mine, The Pit, Irondeep or the Starfall Mine."
              }`}
            </Empty>
          ) : (
            <Tray things={things} taken={laid} onTap={bench.add} note={(k) => `power ${powerOf(k)}`} />
          )}
          {things.length === 0 && here("bench")}
          {things.length > 0 && (
            <Bench awake={count > 0}>
              <Materials title={room.bench} hint={room.empty} limit={limit} laid={laid} names={bench.names} have={bench.have} onChange={bench.put} onClear={bench.clear} />
              {count > 0 && (
                <Part>
                  {piece ? <Grown piece={piece} kind={kind} sum={sum} /> : <Made making={making} sum={sum} />}
                  <Chance pct={piece ? growChance(skill, count, piece.grade) : forgeChance(skill, count)} />
                  <p className="text-xs text-zinc-400">
                    {piece ? (
                      <>
                        <span>If it fails, the materials are lost but the piece is safe.</span>{" "}
                        <span>{`The first upgrade is as likely as making the piece, each next 35% less, never under ${IMPROVE.chanceMin}%.`}</span>
                      </>
                    ) : (
                      <span>If it fails, the materials are lost.</span>
                    )}
                  </p>
                  <Do
                    disabled={busy}
                    onClick={() => {
                      setAt("bench");
                      if (piece) onUpgrade(piece.id, laid);
                      else onForge(making, laid);
                    }}
                  >
                    {piece ? "Upgrade" : CRAFTS[craft].verb}
                  </Do>
                </Part>
              )}
              {here("bench")}
            </Bench>
          )}
        </section>
      )}

      {craft === "smithing" && tab !== "upgrade" && (
        <Crucible
          c={c}
          busy={busy}
          onSmelt={() => {
            setAt("smelt");
            onSmelt();
          }}
        >
          {here("smelt")}
        </Crucible>
      )}

      <p className="text-xs text-zinc-500">
        {`Success chance is ${CRAFTS[craft].skillName} / number of pieces (10–90%). More pieces make stronger gear and grow the skill faster, but fail more often.`}
      </p>
    </Workshop>
  );
}

/** The new piece these materials make. */
function Made({ making, sum }: { making: Making; sum: number }) {
  if (making === "arrows")
    return (
      <Outcome
        icon="arrow-cluster"
        name={
          <>
            <span>Arrows</span> ×{arrowsFrom(sum)}
          </>
        }
      />
    );
  const power = gearPower(making, sum);
  return (
    <Outcome icon={GEAR_ICON[making]} name={gearName(making, power)}>
      <span>{`${STAT_LABEL[GEAR[making].stat]} +${power}`}</span>
      <span className="text-zinc-500"> · </span>
      <span className="text-zinc-400">{`level ${madeLevel(making, power)}`}</span>
      {GEAR[making].needsArrows && <span className="block text-xs text-zinc-400">A bow shoots one arrow each round.</span>}
    </Outcome>
  );
}

/** What the piece in hand becomes. */
function Grown({ piece, kind, sum }: { piece: GearPiece; kind: GearKind; sum: number }) {
  const next = grownPower(kind, piece.power, sum);
  const level = piece.level + madeLevel(kind, next) - madeLevel(kind, piece.power);
  return (
    <Outcome icon={GEAR_ICON[kind]} name={`${piece.name} +${piece.grade + 1}`}>
      <span>{STAT_LABEL[GEAR[kind].stat]}</span> {piece.power} → <b>{next}</b>
      <span className="text-zinc-500"> · </span>
      <span className="text-zinc-400">
        <span>level</span> {piece.level} → {level}
      </span>
    </Outcome>
  );
}

/** One of every ore melts into an Adamant Ingot. */
function Crucible({ c, busy, onSmelt, children }: { c: CharacterView; busy: boolean; onSmelt: () => void; children: ReactNode }) {
  const got = ALL_ORES.filter((k) => c.items.some((i) => i.key === k && i.quantity > 0)).length;
  const ready = got === ALL_ORES.length && c.skills.smithing >= SMITHING.adamantSkill;
  return (
    <section className="flex flex-col gap-3">
      <Heading title="The crucible" note={`One of each of the ${ALL_ORES.length} ores melts into an Adamant Ingot: power 30, fits blades and armour. Needs Smithing ${SMITHING.adamantSkill}.`} />
      <Bench awake={false}>
        <div className="flex items-center gap-3">
          <span className={`flex w-9 shrink-0 justify-center ${ready ? "" : "opacity-60"}`}>
            <Pic k="adamant_ingot" base={1.9} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-bold text-zinc-100">{ITEMS.adamant_ingot.name}</span>
            <span className={`text-xs ${got === ALL_ORES.length ? "text-emerald-400" : "text-zinc-400"}`}>{`Kinds of ore: ${got} of ${ALL_ORES.length}`}</span>
          </span>
          <Small onClick={onSmelt} disabled={busy || !ready}>
            Smelt
          </Small>
        </div>
        {children}
      </Bench>
    </section>
  );
}

/** "Success chance: 45%" over its bar. */
export function Chance({ pct }: { pct: number }) {
  return (
    <div>
      <p className="text-sm text-zinc-300">{`Success chance: ${pct}%`}</p>
      <ChanceBar pct={pct} />
    </div>
  );
}

/** Success odds as a bar: red when risky, amber in between, green when safe. */
export function ChanceBar({ pct }: { pct: number }) {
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
