"use client";

// The Jeweller: combine gems (5 → 1 bigger), melt 3 identical artifacts into
// a new one, and set a gem or a rune signature into gear (one per piece).

import { useState } from "react";
import { ITEMS, type ItemDef, type ItemKey } from "@/content/items";
import { JEWELS, RECIPES } from "@/content/jewels";
import { ENHANCED_TEXT, ONE_OF_A_KIND, bonusText, canSet, isEnhanced, combineChance, gemOf, nextGem, setStats, setChance, wearOf } from "@/server/game/jewels";
import type { Props } from "./city";
import { Act, Divider, GearChooser, WornHint } from "./ui";
import { LETTERS, RUNES, SIGNATURES, runeKey, type Letter } from "@/content/runes";
import { canSign, carveChance, runesFor, signChance, signatureBonus, sigFor } from "@/server/game/runes";

export function Jeweller({ c, busy, act, messages }: Props) {
  const [gearId, setGearId] = useState<string | null>(null);
  const gems = c.items.filter((i) => gemOf(i.key));
  const settable = c.items.filter((i) => setStats(i.key));
  const artifacts = c.items.filter((i) => wearOf(i.key));
  const pieces = c.gear.filter((g) => !g.listed && !g.equipped);
  const piece = pieces.find((g) => g.id === gearId) ?? null;
  const top = Math.max(JEWELS.artifactMinLevel, Math.floor(c.skills.jewelcraft / JEWELS.artifactLevelShare));

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">Jeweller</h2>
      <p className="text-zinc-500">
        Your Jewelcraft: {c.skills.jewelcraft} · Enchanting: {c.skills.enchanting}
      </p>
      {messages}

      <p className="font-bold">Combine gems</p>
      <p className="text-xs text-zinc-500">
        {JEWELS.gemsToCombine} stones of one size make 1 of the next size. Success {combineChance(c.skills.jewelcraft)}%; a failure cracks one
        stone.
      </p>
      {gems.length === 0 && <p className="text-zinc-500">No gems. Cut them in Glimmerdeep, fish pearls in the Brightwater.</p>}
      {gems.map((g) => {
        const next = nextGem(g.key);
        return (
          <p key={g.key}>
            <span className="text-violet-400">{g.name}</span> <span className="text-zinc-500">×{g.quantity}</span>{" "}
            {next ? (
              <Act onClick={() => act("/api/jeweller", { action: "combine_gems", item: g.key })} disabled={busy || g.quantity < JEWELS.gemsToCombine}>
                » {JEWELS.gemsToCombine} → {ITEMS[next].name}
              </Act>
            ) : (
              <span className="text-zinc-600">biggest size</span>
            )}
          </p>
        );
      })}

      <Divider />
      <p className="font-bold">Melt artifacts</p>
      <p className="text-xs text-zinc-500">
        {JEWELS.artifactsToCombine} identical rings, bracelets or amulets melt into a random new one, up to level {top} (Jewelcraft / {JEWELS.artifactLevelShare}).
        Or break one into gems of its main stone and shards (more from higher levels).
      </p>
      {artifacts.length === 0 && <p className="text-zinc-500">No rings, bracelets or amulets in your bag.</p>}
      {artifacts.map((a) => (
        <p key={a.key}>
          <span className="text-amber-300">{a.name}</span> <span className="text-zinc-500">×{a.quantity} · {bonusText(wearOf(a.key)!.bonus)}</span>{" "}
          <Act onClick={() => act("/api/jeweller", { action: "combine_artifacts", item: a.key })} disabled={busy || a.quantity < JEWELS.artifactsToCombine}>
            » melt {JEWELS.artifactsToCombine}
          </Act>{" "}
          {!ONE_OF_A_KIND.includes(a.key) && (
            <Act onClick={() => act("/api/jeweller", { action: "break", item: a.key })} disabled={busy}>
              » break into gems
            </Act>
          )}
        </p>
      ))}

      <Divider />
      <p className="font-bold">Rare recipes</p>
      <p className="text-xs text-zinc-500">Exact ingredients and enough Jewelcraft: a rare recipe always works.</p>
      {RECIPES.map((r) => {
        const def = ITEMS[r.make as ItemKey] as ItemDef;
        const parts = Object.entries(r.parts);
        const ready = c.skills.jewelcraft >= r.skill && parts.every(([k, n]) => (c.items.find((i) => i.key === k)?.quantity ?? 0) >= n);
        return (
          <div key={r.make}>
            <p>
              <span className="text-amber-300">{def.name}</span>{" "}
              <span className="text-zinc-500">
                {def.wear?.slot}, level {def.wear?.level}: {bonusText(def.wear?.bonus ?? {})}
              </span>
            </p>
            <p className="text-xs">
              {parts.map(([k, n], i) => {
                const have = c.items.find((x) => x.key === k)?.quantity ?? 0;
                return (
                  <span key={k} className={have >= n ? "text-emerald-400" : "text-zinc-500"}>
                    {i > 0 && " + "}
                    {n} {(ITEMS[k as ItemKey] as ItemDef)?.name} ({have})
                  </span>
                );
              })}
              <span className={c.skills.jewelcraft >= r.skill ? "text-zinc-500" : "text-red-400"}> · Jewelcraft {r.skill}</span>
            </p>
            {ready && (
              <Act onClick={() => act("/api/jeweller", { action: "recipe", make: r.make })} disabled={busy}>
                » make it
              </Act>
            )}
          </div>
        );
      })}

      <Divider />
      <Runes c={c} busy={busy} act={act} />

      <Divider />
      <p className="font-bold">Set into gear</p>
      <p className="text-xs text-zinc-500">
        One enhancement per piece: a gem, a creature&apos;s heart or soul, a dragon&apos;s paw or tongue, a hide, or a rune signature. A gem
        gives its stone&apos;s stat, a creature part only its first stat, a hide Defense equal to its quality. Its level is added to the
        piece&apos;s level. A failure destroys only what you were setting.
      </p>
      <WornHint />
      {pieces.length === 0 && <p className="text-zinc-500">No gear. Make some at the forge, the tanner&apos;s or the bowyer&apos;s.</p>}
      {!piece && (
        <GearChooser
          pieces={pieces
            .map((g) => ({ id: g.id, text: `${g.name} · level ${g.level}${g.gems.length ? ` ◆ ${g.gems.map((x) => x.name).join(", ")}` : ""}${g.signature ? ` ◆ ${g.signature}` : ""}` }))}
          label="Choose"
          onPick={setGearId}
        />
      )}
      {piece && (
        <>
          <p>
            Into: <span className="font-bold">{piece.name}</span> <span className="text-zinc-500">level {piece.level}</span>{" "}
            <Act onClick={() => setGearId(null)}>change</Act>
          </p>
          {isEnhanced({ gems: piece.gems.map((x) => x.key), signature: piece.signature }) && <p className="text-amber-400">{ENHANCED_TEXT}</p>}
          {settable.length === 0 && <p className="text-zinc-500">Nothing to set: no gems, creature parts or hides in your bag.</p>}
          {settable.map((g) => {
            const s = setStats(g.key)!;
            const why = canSet(
              piece.gems.map((x) => x.key),
              g.key,
              piece.signature,
            );
            if (why === ENHANCED_TEXT) return null;
            return (
              <p key={g.key}>
                <span className="text-violet-400">{g.name}</span>{" "}
                <span className="text-zinc-500">
                  {s.stat} +{s.bonus}, level +{s.level}
                </span>{" "}
                {why ? (
                  <span className="text-xs text-zinc-600">{why}</span>
                ) : (
                  <Act
                    onClick={async () => {
                      if (await act("/api/jeweller", { action: "set_gem", item: g.key as ItemKey, gearId: piece.id })) setGearId(null);
                    }}
                    disabled={busy}
                  >
                    » set ({setChance(c.skills.enchanting, s.level)}%)
                  </Act>
                )}
              </p>
            );
          })}
        </>
      )}
    </div>
  );
}

function Runes({ c, busy, act }: Pick<Props, "c" | "busy" | "act">) {
  const [gearId, setGearId] = useState<string | null>(null);
  const have = (k: string) => c.items.find((i) => i.key === k)?.quantity ?? 0;
  const stones = have("rune_stone");
  const pieces = c.gear.filter((g) => !g.listed && !g.equipped && !g.tempered && !g.poison);
  const enhanced = (g: (typeof pieces)[number]) => isEnhanced({ gems: g.gems.map((x) => x.key), signature: g.signature });
  const piece = pieces.find((g) => g.id === gearId) ?? null;
  const label = (l: Letter) => (l === " " ? "␣" : l);

  return (
    <>
      <p className="font-bold">Carve runes</p>
      <p className="text-xs text-zinc-500">
        One rune stone → one letter. Rune stones: {stones}. A failure splits the stone. Tap a letter:
      </p>
      <div className="flex flex-wrap gap-1">
        {LETTERS.map((l) => (
          <button
            key={l}
            type="button"
            disabled={busy || stones < 1}
            onClick={() => act("/api/jeweller", { action: "carve", letter: l })}
            title={`level ${RUNES[l].level}: ${bonusText(RUNES[l].bonus)} · ${carveChance(c.skills.jewelcraft, l)}%`}
            className="min-w-9 rounded border border-zinc-700 px-1 py-0.5 text-center disabled:opacity-40"
          >
            <span className="font-bold text-violet-400">{label(l)}</span>
            <span className="block text-[10px] text-zinc-500">
              ×{have(runeKey(l))} · {carveChance(c.skills.jewelcraft, l)}%
            </span>
          </button>
        ))}
      </div>

      <Divider />
      <p className="font-bold">Sign gear</p>
      <p className="text-xs text-zinc-500">
        Spell a word with runes on a weapon, armour or shield that is not enhanced yet (no gem, no signature). It gets a new name, more power and a
        bonus. A failure loses the runes.
      </p>
      <WornHint />
      {!piece &&
        (pieces.length === 0 ? (
          <p className="text-zinc-500">No gear to sign.</p>
        ) : (
          <GearChooser
            pieces={pieces.map((g) => ({ id: g.id, text: `${g.name} · power ${g.power}, level ${g.level}${enhanced(g) ? " ◆" : ""}` }))}
            label="Choose"
            onPick={setGearId}
          />
        ))}
      {piece && (
        <>
          <p>
            Sign: <span className="font-bold">{piece.name}</span> <Act onClick={() => setGearId(null)}>change</Act>
          </p>
          {enhanced(piece) && <p className="text-amber-400">{ENHANCED_TEXT}</p>}
          {!enhanced(piece) && SIGNATURES.map((sig) => {
            const why = canSign({ kind: piece.kind, gems: [], signature: null }, sig);
            if (why || !sigFor(sig, c)) return null;
            const need = Object.entries(runesFor(sig.word)) as [string, number][];
            const ready = need.every(([k, n]) => have(k) >= n);
            return (
              <div key={sig.word}>
                <span className="font-bold text-violet-400">{sig.word}</span>{" "}
                <span className="text-zinc-500">
                  +{sig.boost}% power · {bonusText(signatureBonus(sig.word))}
                </span>
                <br />
                <span className="text-xs">
                  {[...sig.word].map((ch, i) => (
                    <span key={i} className={have(runeKey(ch as Letter)) > 0 ? "text-zinc-300" : "text-zinc-600"}>
                      {ch === " " ? "␣" : ch}
                    </span>
                  ))}{" "}
                  <span className="text-zinc-500">{sig.description}</span>{" "}
                </span>
                {ready ? (
                  <Act
                    onClick={async () => {
                      if (await act("/api/jeweller", { action: "sign", word: sig.word, gearId: piece.id })) setGearId(null);
                    }}
                    disabled={busy}
                  >
                    » sign ({signChance(c.skills.enchanting, sig.word)}%)
                  </Act>
                ) : (
                  <span className="text-xs text-zinc-600">not enough runes</span>
                )}
              </div>
            );
          })}
        </>
      )}
    </>
  );
}
