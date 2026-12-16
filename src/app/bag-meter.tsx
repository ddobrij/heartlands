"use client";

// How full the bag is: a bar on the Inventory page and a warning under the stats
// when fewer than ten places are left (like the stamina one).

import { BAG } from "@/content/bag";
import type { CharacterView } from "@/server/game/character-view";

type Bag = CharacterView["bag"];

function tone(bag: Bag) {
  const free = bag.size - bag.used;
  if (free <= 0) return { text: "text-red-400", bar: "bg-red-500" };
  if (free < BAG.warnBelow) return { text: "text-amber-400", bar: "bg-amber-400" };
  return { text: "text-zinc-400", bar: "bg-emerald-500" };
}

/** "Bag: 44 / 100" with a bar under it, on the Inventory page. */
export function BagMeter({ bag }: { bag: Bag }) {
  const t = tone(bag);
  const pct = Math.min(100, Math.round((bag.used / Math.max(1, bag.size)) * 100));
  return (
    <div className="flex flex-col gap-1">
      <p className={`flex justify-between text-sm ${t.text}`}>
        <span>
          Bag: {bag.used} / {bag.size} places
        </span>
        <span className="text-zinc-500">{Math.max(0, bag.size - bag.used)} free</span>
      </p>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800" role="meter" aria-valuemin={0} aria-valuemax={bag.size} aria-valuenow={bag.used}>
        <div className={`h-full rounded-full transition-all ${t.bar}`} style={{ width: `${pct}%` }} />
      </div>
      <BagWarning bag={bag} />
      <p className="text-xs text-zinc-600">Every piece takes a place: 30 Copper Ore take 30. Worn things and arrows take none.</p>
    </div>
  );
}

/** Nothing while there is room; amber under ten free places; red when full. */
export function BagWarning({ bag }: { bag: Bag }) {
  const free = bag.size - bag.used;
  if (free >= BAG.warnBelow) return null;
  if (free < 0)
    return (
      <p className="text-red-400">
        ⚠ Your bag is overfull ({bag.used}/{bag.size}). Nothing new fits until you store or sell {-free} things.
      </p>
    );
  if (free === 0)
    return (
      <p className="text-red-400">
        ⚠ Your bag is full ({bag.used}/{bag.size}). New loot stays on the ground: store things in the bank or at home.
      </p>
    );
  return (
    <p className="text-amber-400">
      ⚠ Fewer than {BAG.warnBelow} places left in your bag ({free} free).
    </p>
  );
}
