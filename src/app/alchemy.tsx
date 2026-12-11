"use client";

// The Alchemist's Lab (brew elixirs from herbs and fish) and the first-aid kit.

import { useState } from "react";
import { ALCHEMY } from "@/content/alchemy";
import { ITEMS, type ItemDef, type ItemKey } from "@/content/items";
import {
  brewChance,
  brewResult,
  elixirName,
  isIngredient,
} from "@/server/game/alchemy";
import type { Props } from "./city";
import { Act, Btn, Divider } from "./ui";
import { GEAR, IMPROVE, POISONING, type GearKind } from "@/content/smithing";
import {
  isGearKind,
  oilStrength,
  poisonChance,
  poisonDamage,
  poisonLevel,
  temperChance,
  temperGain,
} from "@/server/game/smithing";

const KIND_COLOR: Record<string, string> = {
  life: "text-rose-400",
  mana: "text-indigo-300",
  attack: "text-amber-400",
  defense: "text-sky-400",
  stamina: "text-emerald-400",
  poison: "text-lime-500",
};

export function Alchemist({ c, busy, act, messages }: Props) {
  const [chosen, setChosen] = useState<Partial<Record<ItemKey, number>>>({});
  const ingredients = c.items
    .filter((i) => isIngredient(i.key))
    .map((i) => ({
      ...i,
      key: i.key as ItemKey,
      herb: (ITEMS[i.key as ItemKey] as ItemDef).herb!,
    }));
  const count = Object.values(chosen).reduce((a, b) => a + (b ?? 0), 0);
  const { stats, poison } = brewResult(chosen);
  const change = (key: ItemKey, delta: number, have: number) =>
    setChosen((prev) => {
      if (delta > 0 && count >= ALCHEMY.maxIngredients) return prev;
      return {
        ...prev,
        [key]: Math.max(0, Math.min(have, (prev[key] ?? 0) + delta)),
      };
    });

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">Alchemist&apos;s Lab</h2>
      <p className="text-zinc-500">
        Your Alchemy: {c.skills.alchemy}. Each herb gives its power ×{" "}
        {ALCHEMY.brewFactor} to the elixir. More herbs make a stronger elixir
        but a harder brew. Never mix poison with other herbs: the pot explodes!
        Only poisonous herbs together make a poison vial (their poison adds up,
        at most {ALCHEMY.vialMaxPoison}): throw it at a monster in a fight.
      </p>
      {ingredients.length === 0 && (
        <p className="text-zinc-500">
          No herbs or fish in your bag. Gather herbs on meadows and fish in the
          Brightwater.
        </p>
      )}
      {ingredients.map((i) => (
        <div key={i.key} className="flex items-center justify-between gap-2">
          <span>
            {i.name}{" "}
            <span className={KIND_COLOR[i.herb.kind]}>
              {i.herb.kind}{" "}
              {i.herb.power > 0 ? `+${i.herb.power}` : i.herb.power}
            </span>{" "}
            <span className="text-zinc-500">×{i.quantity}</span>
          </span>
          <span className="flex items-center gap-3">
            <Act
              onClick={() => change(i.key, -1, i.quantity)}
              label={`fewer ${i.name}`}
            >
              −
            </Act>
            <span className="w-6 text-center">{chosen[i.key] ?? 0}</span>
            <Act
              onClick={() => change(i.key, 1, i.quantity)}
              label={`more ${i.name}`}
            >
              +
            </Act>
          </span>
        </div>
      ))}
      {count > 0 &&
        (poison > 0 ? (
          <p className="text-lime-400">
            ☠ There is poison in the pot. It will explode and hurt you!
          </p>
        ) : (
          <p className="text-zinc-300">
            {count} {count === 1 ? "ingredient" : "ingredients"} →{" "}
            {elixirName(stats)}. Success {brewChance(c.skills.alchemy, count)}%.
          </p>
        ))}
      <Btn
        onClick={async () => {
          if (await act("/api/alchemy", { herbs: chosen })) setChosen({});
        }}
        disabled={busy || count === 0}
        tone="gold"
        className="w-full py-3"
      >
        🧪 Brew
      </Btn>
      {messages}
      <Temper c={c} busy={busy} act={act} />
      <Poison c={c} busy={busy} act={act} />
    </div>
  );
}

/** Tempering gear with nut oil: more power, same level. */
function Temper({ c, busy, act }: Omit<Props, "messages">) {
  const [gearId, setGearId] = useState<string | null>(null);
  const [nuts, setNuts] = useState<Record<string, number>>({});
  const owned = c.items.filter(
    (i) => (ITEMS[i.key as ItemKey] as ItemDef)?.nut,
  );
  const pieces = c.gear.filter(
    (g) => !g.listed && g.tempered < IMPROVE.maxTempers && isGearKind(g.kind),
  );
  const piece = pieces.find((g) => g.id === gearId) ?? null;
  const count = Object.values(nuts).reduce((a, b) => a + b, 0);
  const sum = owned.reduce(
    (t, i) =>
      t + (nuts[i.key] ?? 0) * ((ITEMS[i.key as ItemKey] as ItemDef).nut ?? 0),
    0,
  );
  const oil = oilStrength(sum);

  return (
    <>
      <Divider />
      <p className="font-bold">Temper gear with oil</p>
      <p className="text-xs text-zinc-500">
        Press nuts into oil and rub it into a piece: its power grows but its
        level stays the same. Up to {IMPROVE.maxTempers} times. Tempered pieces
        cannot be signed. A failure burns only the nuts.
      </p>
      {owned.length === 0 && (
        <p className="text-zinc-500">
          No nuts. Hazelnuts, walnuts and cedar nuts grow only in the Nut Grove [280S / 275E], the farthest grove of all.
        </p>
      )}
      {owned.length > 0 &&
        !piece &&
        pieces.map((g) => (
          <Act key={g.id} onClick={() => setGearId(g.id)}>
            » {g.name}{" "}
            <span className="text-zinc-500">
              power {g.power}, tempered {g.tempered}/{IMPROVE.maxTempers}
            </span>
          </Act>
        ))}
      {piece && (
        <>
          <p>
            Temper: <span className="font-bold">{piece.name}</span>{" "}
            <Act onClick={() => setGearId(null)}>change</Act>
          </p>
          {owned.map((i) => (
            <div
              key={i.key}
              className="flex items-center justify-between gap-2"
            >
              <span>
                {i.name}{" "}
                <span className="text-zinc-500">
                  (oil {(ITEMS[i.key as ItemKey] as ItemDef).nut}, you have{" "}
                  {i.quantity})
                </span>
              </span>
              <span className="flex items-center gap-3">
                <Act
                  onClick={() =>
                    setNuts((p) => ({
                      ...p,
                      [i.key]: Math.max(0, (p[i.key] ?? 0) - 1),
                    }))
                  }
                  label={`fewer ${i.name}`}
                >
                  −
                </Act>
                <span className="w-6 text-center">{nuts[i.key] ?? 0}</span>
                <Act
                  onClick={() =>
                    setNuts((p) =>
                      count >= IMPROVE.maxNuts
                        ? p
                        : {
                            ...p,
                            [i.key]: Math.min(i.quantity, (p[i.key] ?? 0) + 1),
                          },
                    )
                  }
                  label={`more ${i.name}`}
                >
                  +
                </Act>
              </span>
            </div>
          ))}
          {count > 0 && (
            <p className="text-zinc-300">
              Oil strength {oil} → power {piece.power} →{" "}
              {piece.power + temperGain(piece.kind as GearKind, oil)}. Success{" "}
              {temperChance(
                c.skills[GEAR[piece.kind as GearKind].craft],
                c.skills.alchemy,
                piece.power,
                oil,
              )}
              %.
            </p>
          )}
          <Act
            onClick={async () => {
              if (
                await act("/api/gear", { action: "temper", id: piece.id, nuts })
              ) {
                setNuts({});
                setGearId(null);
              }
            }}
            disabled={busy || count === 0}
          >
            » Temper
          </Act>
        </>
      )}
    </>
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
        First-aid kit{inFight ? " — drinking or throwing gives the monster a free blow; thrown poison bites next round" : ""}:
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

/** Poisoning weapons and gloves: each landed blow burns the foe. */
function Poison({ c, busy, act }: Omit<Props, "messages">) {
  const [gearId, setGearId] = useState<string | null>(null);
  const [herbs, setHerbs] = useState<Record<string, number>>({});
  const owned = c.items.filter(
    (i) => (ITEMS[i.key as ItemKey] as ItemDef)?.herb?.kind === "poison",
  );
  const pieces = c.gear.filter(
    (g) =>
      !g.listed && !g.poison && POISONING.kinds.includes(g.kind as GearKind),
  );
  const piece = pieces.find((g) => g.id === gearId) ?? null;
  const count = Object.values(herbs).reduce((a, b) => a + b, 0);
  const raw = owned.reduce(
    (t, i) =>
      t +
      (herbs[i.key] ?? 0) *
        Math.abs((ITEMS[i.key as ItemKey] as ItemDef).herb!.power),
    0,
  );
  const strength = Math.min(POISONING.maxStrength, raw);

  return (
    <>
      <Divider />
      <p className="font-bold">Poison a weapon</p>
      <p className="text-xs text-zinc-500">
        Coat a weapon, bow, staff or gloves with poisonous herbs or fish. Every
        blow that lands burns the foe for strength / {POISONING.damageDivisor},
        through any armour. The piece&apos;s level grows by strength /{" "}
        {POISONING.levelDivisor}. Stronger poison is harder to apply; a failure
        loses the herbs. Poisoned pieces cannot be signed.
      </p>
      {owned.length === 0 && (
        <p className="text-zinc-500">
          No poisons. Hemlock, henbane and death cap grow in the wild;
          pufferfish swim in the river.
        </p>
      )}
      {owned.length > 0 &&
        !piece &&
        (pieces.length === 0 ? (
          <p className="text-zinc-500">No clean weapons or gloves.</p>
        ) : (
          pieces.map((g) => (
            <Act key={g.id} onClick={() => setGearId(g.id)}>
              » {g.name} <span className="text-zinc-500">level {g.level}</span>
            </Act>
          ))
        ))}
      {piece && (
        <>
          <p>
            Poison: <span className="font-bold">{piece.name}</span>{" "}
            <Act onClick={() => setGearId(null)}>change</Act>
          </p>
          {owned.map((i) => (
            <div
              key={i.key}
              className="flex items-center justify-between gap-2"
            >
              <span>
                <span className="text-lime-400">{i.name}</span>{" "}
                <span className="text-zinc-500">
                  (poison{" "}
                  {Math.abs((ITEMS[i.key as ItemKey] as ItemDef).herb!.power)},
                  you have {i.quantity})
                </span>
              </span>
              <span className="flex items-center gap-3">
                <Act
                  onClick={() =>
                    setHerbs((p) => ({
                      ...p,
                      [i.key]: Math.max(0, (p[i.key] ?? 0) - 1),
                    }))
                  }
                  label={`fewer ${i.name}`}
                >
                  −
                </Act>
                <span className="w-6 text-center">{herbs[i.key] ?? 0}</span>
                <Act
                  onClick={() =>
                    setHerbs((p) =>
                      count >= POISONING.maxHerbs
                        ? p
                        : {
                            ...p,
                            [i.key]: Math.min(i.quantity, (p[i.key] ?? 0) + 1),
                          },
                    )
                  }
                  label={`more ${i.name}`}
                >
                  +
                </Act>
              </span>
            </div>
          ))}
          {count > 0 && (
            <p className="text-zinc-300">
              Strength {strength} → +{poisonDamage(strength)} damage per blow,
              level {piece.level} → {piece.level + poisonLevel(strength)}.
              Success {poisonChance(c.skills.alchemy, strength)}%.
            </p>
          )}
          <Act
            onClick={async () => {
              if (
                await act("/api/gear", {
                  action: "poison",
                  id: piece.id,
                  herbs,
                })
              ) {
                setHerbs({});
                setGearId(null);
              }
            }}
            disabled={busy || count === 0}
          >
            » Apply poison
          </Act>
        </>
      )}
    </>
  );
}
