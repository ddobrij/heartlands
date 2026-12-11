"use client";

// A trader's stall or a trademaster's tent on your tile.

import { ITEMS } from "@/content/items";
import { TRADERS, TRADER_GROUPS, traderAt } from "@/content/quests";
import type { CharacterView } from "@/server/game/character-view";
import { Btn } from "./ui";

export function TraderStall({ c, busy, act }: { c: CharacterView; busy: boolean; act: (url: string, body?: unknown) => Promise<boolean> }) {
  if (c.inCity || c.insideMine) return null;
  const who = traderAt(c.x, c.y);
  if (!who) return null;
  const have = (k: string) => c.items.find((i) => i.key === k)?.quantity ?? 0;

  if (who.kind === "trader") {
    const t = who.trader;
    const done = c.quests.includes(t.key);
    return (
      <div className="rounded border border-amber-800 p-2 text-sm">
        <p className="text-amber-300">🧺 {t.name}</p>
        {done ? (
          <p className="text-zinc-500">&quot;Thank you again, friend!&quot;</p>
        ) : (
          <>
            <p className="text-zinc-300">&quot;{t.line}&quot;</p>
            <p className="text-zinc-500">
              Wants: {t.quantity} {ITEMS[t.wants].name} (you have {have(t.wants)}) · Reward: {t.xp} experience, {t.gold} gold
            </p>
            <Btn onClick={() => act("/api/quest")} disabled={busy || have(t.wants) < t.quantity} tone="gold" className="mt-1 w-full py-2">
              Give {t.quantity} {ITEMS[t.wants].name}
            </Btn>
          </>
        )}
      </div>
    );
  }

  const g = TRADER_GROUPS[who.group];
  const ring = TRADERS.filter((t) => t.group === who.group);
  const helped = ring.filter((t) => c.quests.includes(t.key)).length;
  const paid = c.quests.includes(g.master.key);
  return (
    <div className="rounded border border-amber-800 p-2 text-sm">
      <p className="text-amber-300">💰 {g.master.name}</p>
      <p className="text-zinc-500">
        Help all {ring.length} traders of {g.name}: {helped}/{ring.length}. Bonus: {g.xp} experience, {g.gold} gold and a {ITEMS[g.item].name}.
      </p>
      <ul className="text-xs text-zinc-500">
        {ring.map((t) => (
          <li key={t.key} className={c.quests.includes(t.key) ? "text-emerald-500" : ""}>
            {c.quests.includes(t.key) ? "✓" : "·"} {t.name} [{t.y >= 0 ? `${t.y}N` : `${-t.y}S`}/{t.x >= 0 ? `${t.x}E` : `${-t.x}W`}] wants {t.quantity}{" "}
            {ITEMS[t.wants].name}
          </li>
        ))}
      </ul>
      {paid ? (
        <p className="text-zinc-500">&quot;You have your reward. Come back any time.&quot;</p>
      ) : (
        <Btn onClick={() => act("/api/quest")} disabled={busy || helped < ring.length} tone="gold" className="mt-1 w-full py-2">
          Collect the bonus
        </Btn>
      )}
    </div>
  );
}
