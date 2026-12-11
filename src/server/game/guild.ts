// Guild task rules: pure functions.

import type { GuildTask } from "@/content/guild";
import { CITY_DEFS } from "@/content/world";

export type ActiveTask = GuildTask & { have: number };

export function activeTask(value: unknown): ActiveTask | null {
  if (!value || typeof value !== "object" || !("id" in value)) return null;
  return value as ActiveTask;
}

/** A kill counts toward a hunt task. Returns the new task and a log line, or null. */
export function countKill(task: unknown, monster: string) {
  const t = activeTask(task);
  if (!t || t.kind !== "hunt" || t.monster !== monster || t.have >= t.need) return null;
  const next = { ...t, have: t.have + 1 };
  const line = next.have >= next.need ? `Guild task done: ${next.have}/${next.need}! Report to the Guild Hall of ${CITY_DEFS[t.city].name}.` : `Guild task: ${next.have}/${next.need}.`;
  return { task: next, line };
}

