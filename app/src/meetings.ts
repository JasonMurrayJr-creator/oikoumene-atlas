import type { Council } from "./atlas-data";

/* A council comes onto the map shortly before it meets and leaves some while after it. For Palamas that is about
   two months before and four after; for Athanasius, whose years pass faster, nine months and twenty-one. */
const LEAD = 0.15;
const TRAIL = 0.35;

/* How strongly a council is present: 0 away from its date, 1 while it meets, and in between as it comes and goes. */
export function presence({ time }: Council, t: number | null, linger: number): number {
  if (t === null) return 0;
  if (t < time.from) return Math.max(0, 1 - (time.from - t) / (LEAD * linger));
  return Math.min(1, Math.max(0, 2 * (1 - (t - time.to) / (TRAIL * linger))));
}

/* The councils switched by hand, on or off. All others follow the timeline. */
export type ByHand = Map<string, boolean>;

/* A council that is switched on by hand stays at every date. */
export const strength = (byHand: ByHand, c: Council, t: number | null, linger: number): number => {
  const set = byHand.get(c.id);
  return set === undefined ? presence(c, t, linger) : Number(set);
};
