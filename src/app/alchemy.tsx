"use client";

// The Alchemist's Lab (brew elixirs from herbs and fish, temper gear with nut oil, poison weapons;
// its look is in workshop.tsx) and the first-aid kit.

import { useState, type ReactNode } from "react";
import { ALCHEMY, ELIXIR_LABEL } from "@/content/alchemy";
import { GEAR_ICON } from "@/content/icons";
import { ITEMS, type ItemDef, type ItemKey } from "@/content/items";
import { STAT_LABEL } from "@/content/jewels";
import { GEAR, IMPROVE, POISONING, type GearKind } from "@/content/smithing";
import { brewChance, brewResult, elixirName, isIngredient, vialChance } from "@/server/game/alchemy";
import { isGearKind, coatStrength, coated, oilStrength, poisonBlock, poisonChance, temperChance, temperGain } from "@/server/game/smithing";
import { buildingName, cityOf } from "@/server/game/world";
import type { Props } from "./city";
import { Chance } from "./forge";
import { skillNow, skillText } from "./lib/skills";
import { Btn, WornHint } from "./ui";
import { Bench, Do, Empty, Heading, InHand, Materials, Outcome, Part, Rack, Tabs, Tray, Workshop, useAnswer, useLaid } from "./workshop";

const KIND_COLOR: Record<string, string> = {
  life: "text-rose-400",
  mana: "text-indigo-300",
  attack: "text-amber-400",
  defense: "text-sky-400",
  stamina: "text-emerald-400",
  poison: "text-lime-500",
};

type Tab = "brew" | "temper" | "poison";
const TABS: [Tab, string, string][] = [
  ["brew", "cauldron", "Elixirs"],
  ["temper", "acorn", "Tempering"],
  ["poison", "poison-bottle", "Poison"],
];

type Room = Pick<Props, "c" | "busy" | "act"> & { here: (at: string) => ReactNode; setAt: (at: string | null) => void };

const defOf = (key: string) => ITEMS[key as ItemKey] as ItemDef;
const herbOf = (key: string) => defOf(key).herb!;

export function Alchemist({ c, busy, act, messages }: Props) {
  const [tab, setTab] = useState<Tab>("brew");
  const { setAt, here } = useAnswer(busy, messages);
  const room: Room = { c, busy, act, here, setAt };
  return (
    <Workshop
      master="alchemy"
      name={buildingName("alchemist", cityOf(c))}
      words="Something green turns slowly in the cauldron. Glass clinks, steam beads on the shelves, and the alchemist counts drops under the breath."
      skills={[["Alchemy", skillText(c, "alchemy")]]}
    >
      <Tabs
        tabs={TABS}
        tab={tab}
        onTab={(next) => {
          setTab(next);
          setAt(null);
        }}
      />
      {tab === "brew" && <Brew {...room} />}
      {tab === "temper" && <Temper {...room} />}
      {tab === "poison" && <Poison {...room} />}
    </Workshop>
  );
}

/** Herbs and fish in one pot: an elixir, a poison vial, or a bang. */
function Brew({ c, busy, act, here, setAt }: Room) {
  const things = c.items.filter((i) => isIngredient(i.key));
  const pot = useLaid(things, ALCHEMY.maxIngredients);
  const { laid, count } = pot;
  const { stats, poison } = brewResult(laid);
  const vial = Math.min(ALCHEMY.vialMaxPoison, poison);
  const onlyPoison = poison > 0 && Object.values(stats).every((v) => v === 0);
  const skill = skillNow(c, "alchemy");

  return (
    <section className="flex flex-col gap-3">
      <Heading
        title="Brew an elixir"
        note={`Each herb gives its power × ${ALCHEMY.brewFactor}. More herbs make a stronger elixir but a harder brew.`}
      />
      {things.length === 0 ? (
        <Empty>No herbs or fish in your bag. Gather herbs on meadows and fish in the Brightwater.</Empty>
      ) : (
        <Tray
          things={things}
          taken={laid}
          onTap={pot.add}
          note={(k) => {
            const { kind, power } = herbOf(k);
            return kind === "poison" ? `Poison ${Math.abs(power)}` : `${ELIXIR_LABEL[kind]} +${power}`;
          }}
          tint={(k) => KIND_COLOR[herbOf(k).kind]}
        />
      )}
      {things.length === 0 && here("brew")}
      {things.length > 0 && (
        <Bench awake={count > 0}>
          <Materials title="In the cauldron" hint="Only water for now. Tap a herb above." limit={ALCHEMY.maxIngredients} laid={laid} names={pot.names} have={pot.have} onChange={pot.put} onClear={pot.clear} />
          {count > 0 && (
            <Part>
              {onlyPoison ? (
                <>
                  <Outcome icon="poison-bottle" tint="text-lime-500" name={elixirName({ ...stats, poison: vial })}>
                    <span>Throw it at a monster in a fight.</span>
                  </Outcome>
                  <Chance pct={vialChance(skill, vial)} />
                </>
              ) : poison > 0 ? (
                <p className="font-bold text-rose-300">☠ There is poison in the pot. It will explode and hurt you!</p>
              ) : (
                <>
                  <Outcome icon="round-potion" tint="text-pink-300" name={elixirName(stats)} />
                  <Chance pct={brewChance(skill, count)} />
                </>
              )}
              <Do
                disabled={busy}
                onClick={async () => {
                  setAt("brew");
                  if (await act("/api/alchemy", { herbs: laid })) pot.clear();
                }}
              >
                Brew
              </Do>
            </Part>
          )}
          {here("brew")}
        </Bench>
      )}
      <p className="text-xs text-zinc-500">
        {`Never mix poison with other herbs: the pot explodes! Only poisonous herbs together make a poison vial: their poison adds up, at most ${ALCHEMY.vialMaxPoison}.`}
      </p>
    </section>
  );
}

/** Tempering gear with nut oil: more power, same level. */
function Temper({ c, busy, act, here, setAt }: Room) {
  const [gearId, setGearId] = useState<string | null>(null);
  const things = c.items.filter((i) => defOf(i.key)?.nut);
  const press = useLaid(things, IMPROVE.maxNuts);
  const { laid, count } = press;
  const pieces = c.gear.filter((g) => !g.listed && !g.equipped && g.tempered < IMPROVE.maxTempers && isGearKind(g.kind));
  const piece = pieces.find((g) => g.id === gearId) ?? null;
  const nutOf = (key: string) => defOf(key).nut ?? 0;
  const oil = oilStrength(Object.entries(laid).reduce((sum, [key, n]) => sum + n * nutOf(key), 0));
  const kind = piece?.kind as GearKind;

  return (
    <section className="flex flex-col gap-3">
      <Heading
        title="Temper gear with oil"
        note={`Press nuts into oil and rub it into a piece: its power grows but its level stays the same. Up to ${IMPROVE.maxTempers} times. Tempered pieces cannot be signed. A failure burns only the nuts.`}
      />
      {things.length === 0 && <Empty>No nuts. Hazelnuts, walnuts and cedar nuts grow only in the Nut Grove [280S / 275E], the farthest grove of all.</Empty>}
      {things.length > 0 && !piece && (
        <>
          <WornHint />
          {pieces.length === 0 ? (
            <Empty>No gear to temper.</Empty>
          ) : (
            <Rack
              pieces={pieces.map((g) => ({ id: g.id, kind: g.kind, name: g.name, notes: [`power ${g.power}`, `tempered ${g.tempered}/${IMPROVE.maxTempers}`] }))}
              onPick={(id) => {
                setGearId(id);
                setAt(null);
              }}
            />
          )}
        </>
      )}
      {things.length > 0 && piece && (
        <>
          <InHand name={piece.name} level={piece.level} note={`tempered ${piece.tempered}/${IMPROVE.maxTempers}`} onChange={() => setGearId(null)} />
          <Tray things={things} taken={laid} onTap={press.add} note={(k) => `oil ${nutOf(k)}`} />
          <Bench awake={count > 0}>
            <Materials title="Under the press" hint="The press is dry. Tap a nut above." limit={IMPROVE.maxNuts} laid={laid} names={press.names} have={press.have} onChange={press.put} onClear={press.clear} />
            {count > 0 && (
              <Part>
                <Outcome icon={GEAR_ICON[kind]} name={piece.name}>
                  <span>{STAT_LABEL[GEAR[kind].stat]}</span> {piece.power} → <b>{piece.power + temperGain(kind, oil)}</b>
                  <span className="text-zinc-500"> · </span>
                  <span className="text-zinc-400">
                    <span>Oil strength</span> {oil}
                  </span>
                </Outcome>
                <Chance pct={temperChance(c.skills[GEAR[kind].craft], c.skills.alchemy, piece.power, oil)} />
                <Do
                  disabled={busy}
                  onClick={async () => {
                    setAt("temper");
                    if (await act("/api/gear", { action: "temper", id: piece.id, nuts: laid })) {
                      press.clear();
                      setGearId(null);
                    }
                  }}
                >
                  Temper
                </Do>
              </Part>
            )}
          </Bench>
        </>
      )}
      {here("temper")}
    </section>
  );
}

/** Poisoning weapons and gloves: each landed blow burns the foe. */
function Poison({ c, busy, act, here, setAt }: Room) {
  const [gearId, setGearId] = useState<string | null>(null);
  const things = c.items.filter((i) => defOf(i.key)?.herb?.kind === "poison");
  const bowl = useLaid(things, POISONING.maxHerbs);
  const { laid, count } = bowl;
  const pieces = c.gear.filter((g) => !g.listed && !g.equipped && !poisonBlock(g));
  const piece = pieces.find((g) => g.id === gearId) ?? null;
  const poisonOf = (key: string) => Math.abs(herbOf(key).power);
  const strength = coatStrength(Object.entries(laid).reduce((sum, [key, n]) => sum + n * poisonOf(key), 0));
  const after = piece && coated(piece, strength);

  return (
    <section className="flex flex-col gap-3">
      <Heading
        title="Poison a weapon"
        note={`Coat a weapon, bow, staff or gloves with poisonous herbs or fish. Every blow that lands burns the foe for 1 up to the poison's whole strength, through any armour. One coat takes up to ${POISONING.maxHerbs} herbs or fish and gives a quarter of their poison; coat a piece again to make it stronger, up to ${POISONING.maxStrength}. The piece's level grows by strength / ${POISONING.levelDivisor}. The stronger the piece's poison becomes, the harder the coat; a failure loses only the herbs. Poisoned pieces cannot be signed, and signed ones cannot be poisoned.`}
      />
      {things.length === 0 && <Empty>No poisons. Hemlock, henbane and death cap grow in the wild; pufferfish swim in the river.</Empty>}
      {things.length > 0 && !piece && (
        <>
          <WornHint />
          {pieces.length === 0 ? (
            <Empty>No weapons or gloves that can take poison.</Empty>
          ) : (
            <Rack
              pieces={pieces.map((g) => ({ id: g.id, kind: g.kind, name: g.name, notes: [`power ${g.power}`, `level ${g.level}`, ...(g.poison ? [`poison ${g.poison}`] : [])] }))}
              onPick={(id) => {
                setGearId(id);
                setAt(null);
              }}
            />
          )}
        </>
      )}
      {things.length > 0 && piece && after && (
        <>
          <InHand name={piece.name} level={piece.level} note={`poison ${piece.poison}/${POISONING.maxStrength}`} onChange={() => setGearId(null)} />
          <Tray things={things} taken={laid} onTap={bowl.add} note={(k) => `Poison ${poisonOf(k)}`} tint={() => KIND_COLOR.poison} />
          <Bench awake={count > 0}>
            <Materials title="In the mortar" hint="The mortar is clean. Tap a poison above." limit={POISONING.maxHerbs} laid={laid} names={bowl.names} have={bowl.have} onChange={bowl.put} onClear={bowl.clear} />
            {count > 0 && (
              <Part>
                <Outcome icon={GEAR_ICON[piece.kind]} tint="text-lime-500" name={piece.name}>
                  <span className="block">{`Level after poisoning: ${after.level} (now ${piece.level})`}</span>
                  <span className="block">{`Poison after this coat: ${after.poison} of ${POISONING.maxStrength} (now ${piece.poison})`}</span>
                  <span className="block text-zinc-400">{`+1 to ${after.poison} damage per blow`}</span>
                </Outcome>
                {after.level > c.level && <p className="text-sm text-rose-300">{`You are level ${c.level}: you can wear it only from level ${after.level}.`}</p>}
                <Chance pct={poisonChance(c.skills.alchemy, after.poison)} />
                <Do
                  disabled={busy}
                  onClick={async () => {
                    setAt("poison");
                    if (await act("/api/gear", { action: "poison", id: piece.id, herbs: laid })) {
                      bowl.clear();
                      setGearId(null);
                    }
                  }}
                >
                  Apply poison
                </Do>
              </Part>
            )}
          </Bench>
        </>
      )}
      {here("poison")}
    </section>
  );
}

/** First-aid kit: drink an elixir. Hidden when you have none. */
export function Kit({ c, busy, act, inFight = false }: Omit<Props, "messages"> & { inFight?: boolean }) {
  const shown = c.elixirs.filter((e) => inFight || e.poison === 0);
  const [picked, setPicked] = useState<string | null>(null);
  if (shown.length === 0) return null;
  // Keep the choice valid when the last one of an elixir is drunk.
  const chosen = shown.find((e) => e.id === picked) ?? shown[0];
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm text-zinc-500">
        First-aid kit{inFight ? " — drinking or throwing gives the monster a free blow; thrown poison bites at once" : ""}:
      </p>
      <div className="flex items-center gap-2">
        <select
          value={chosen.id}
          onChange={(e) => setPicked(e.target.value)}
          aria-label="Choose an elixir"
          className="min-w-0 flex-1 rounded border border-sky-800 bg-zinc-900 px-2 py-2 text-sky-300"
        >
          {shown.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
        <span className="shrink-0 text-zinc-500">×{chosen.quantity}</span>
        <Btn onClick={() => act("/api/elixir", { id: chosen.id, action: "drink" })} disabled={busy} className="shrink-0 px-3 py-2">
          {chosen.poison > 0 ? "Throw" : "Drink"}
        </Btn>
      </div>
    </div>
  );
}
