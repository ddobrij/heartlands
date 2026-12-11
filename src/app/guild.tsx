"use client";

// The Guild Hall: today's three tasks, the one you are on, and handing it in.

import { guildDay, guildTasks, taskText } from "@/content/guild";
import { ITEMS } from "@/content/items";
import { CITY_DEFS, isCityKey } from "@/content/world";
import type { CharacterView } from "@/server/game/character-view";
import { cityOf } from "@/server/game/world";
import type { Props } from "./city";
import { Act, Btn, Divider } from "./ui";
import { FoundClan } from "./clan";

export function GuildHall({ c, busy, act, messages }: Props) {
  const city = cityOf(c);
  if (!isCityKey(city)) return null;
  const tasks = guildTasks(city, guildDay(new Date()));
  const current = c.guildTask;
  const have = (k: string) => c.items.find((i) => i.key === k)?.quantity ?? 0;
  const ready =
    current && current.city === city && (current.kind === "hunt" ? current.have >= current.need : have(current.item!) >= current.need);

  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-bold">Guild Hall of {CITY_DEFS[city].name}</h2>
      <p className="text-xs text-zinc-500">Three new tasks every day (they change at midnight UTC). One task at a time.</p>
      {messages}
      {current && (
        <div className="rounded border border-amber-800 p-2">
          <p className="text-amber-300">📜 Your task: {taskText(current)}</p>
          <p className="text-zinc-500">
            {current.kind === "hunt" ? `Killed ${current.have}/${current.need}.` : `You have ${have(current.item!)}/${current.need}.`} Reward:{" "}
            {current.xp} experience, {current.gold} gold{current.prize && `, a ${ITEMS[current.prize].name}`}.
            {current.city !== city && ` Hand it in at the Guild Hall of ${CITY_DEFS[current.city].name}.`}
          </p>
          <div className="mt-1 flex gap-3">
            <Btn onClick={() => act("/api/guild", { action: "hand_in" })} disabled={busy || !ready} tone="gold" className="flex-1 py-2">
              Hand in
            </Btn>
            <Act onClick={() => act("/api/guild", { action: "drop" })} disabled={busy}>
              give up
            </Act>
          </div>
        </div>
      )}
      <Divider />
      {tasks.map((t, i) => {
        const done = c.guildDone.includes(t.id);
        return (
          <div key={t.id}>
            <p className={done ? "text-zinc-600 line-through" : ""}>
              {i + 1}. {taskText(t)}
            </p>
            <p className="text-xs text-zinc-500">
              Reward: {t.xp} experience, {t.gold} gold{t.prize && `, a ${ITEMS[t.prize].name}`}
              {done && " · done today"}
            </p>
            {!done && !current && (
              <Act onClick={() => act("/api/guild", { action: "take", index: i })} disabled={busy}>
                » take this task
              </Act>
            )}
          </div>
        );
      })}
      <Divider />
      <FoundClan c={c} busy={busy} act={act} />
    </div>
  );
}

/** One line on the map screen while you are on a guild task. */
export function GuildLine({ c }: { c: CharacterView }) {
  const t = c.guildTask;
  if (!t) return null;
  const n = t.kind === "hunt" ? t.have : (c.items.find((i) => i.key === t.item)?.quantity ?? 0);
  return (
    <p className="text-sm text-amber-300/80">
      📜 {taskText(t)}: {Math.min(n, t.need)}/{t.need}
    </p>
  );
}
