// Values that come back over time (health, stamina): stored value + the
// moment it was saved. The current value is computed on the fly.

export type Regen = { value: number; max: number; updatedAt: Date };

/** Value right now, counting what came back since it was saved. */
export function regenNow(r: Regen, now: Date, periodSeconds: number) {
  if (r.value >= r.max) return Math.min(r.value, r.max);
  const seconds = Math.max(0, (now.getTime() - r.updatedAt.getTime()) / 1000);
  return Math.min(r.max, r.value + Math.floor(seconds / periodSeconds));
}

/** Seconds until the next point (0 if full). */
export function regenSecondsToNext(r: Regen, now: Date, periodSeconds: number) {
  if (regenNow(r, now, periodSeconds) >= r.max) return 0;
  const seconds = Math.max(0, (now.getTime() - r.updatedAt.getTime()) / 1000);
  return Math.ceil(periodSeconds - (seconds % periodSeconds));
}

/**
 * Current value plus a timestamp to save with it, keeping the partial
 * progress towards the next point. Change `value` and save both.
 */
export function regenSettle(r: Regen, now: Date, periodSeconds: number) {
  const value = regenNow(r, now, periodSeconds);
  const elapsed = Math.max(0, now.getTime() - r.updatedAt.getTime());
  const leftover = value >= r.max ? 0 : elapsed % (periodSeconds * 1000);
  return { value, updatedAt: new Date(now.getTime() - leftover) };
}
