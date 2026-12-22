import { councils, FIRST_YEAR, LAST_YEAR, route, type Point } from "./atlas-data";

export const SPEEDS = [{ rate: 0.5, label: "Slow" }, { rate: 1, label: "Normal" }, { rate: 2, label: "Fast" }];

/* One month a second at normal speed. Only stays too short to read at that pace, such as a week in captivity, take longer. */
const YEARS_PER_SECOND = 1 / 12;
/* About four words a second, and never less than four seconds. */
const reading = (text: string) => Math.max(4, 1.5 + text.split(" ").length / 4);
/* Every road is slow enough to follow by eye, and a long one takes longer. */
const road = (a: Point, b: Point) => Math.min(6, 2 + Math.hypot((b.lon - a.lon) * 0.76, b.lat - a.lat));

interface Stretch { from: number; to: number; seconds: number }
const stretch = (from: number, to: number, least: number): Stretch => ({ from, to, seconds: Math.max((to - from) / YEARS_PER_SECOND, least) });
const stretches = route.flatMap((s, i) => {
  const next = route[i + 1];
  return [stretch(Math.max(s.time.from, FIRST_YEAR), s.time.to, reading(s.claim.evidence[0]!.says)), ...(next ? [stretch(s.time.to, next.time.from, road(s.place as Point, next.place as Point))] : [])];
}).filter((s) => s.to > s.from);
stretches.push(stretch(stretches.at(-1)!.to, LAST_YEAR, 0));

/* Every arrival of Palamas and every council. Two that fall together count once, at the later one, so that both can be seen. */
export const events = [...route.map((s) => s.time.from), ...councils.map((c) => c.time.from)]
  .filter((t) => t > FIRST_YEAR)
  .sort((a, b) => a - b)
  .filter((t, i, all) => i === all.length - 1 || all[i + 1]! - t > 0.015);
export const nextEvent = (t: number) => events.find((e) => e > t + 0.005);
export const previousEvent = (t: number) => events.findLast((e) => e < t - 0.005);

/* The moment reached after some seconds of play. It never jumps over a stay, however short. */
export function advance(t: number, seconds: number): number {
  for (const s of stretches) {
    if (t >= s.to) continue;
    const pace = (s.to - s.from) / s.seconds;
    const need = (s.to - t) / pace;
    if (seconds < need) return t + seconds * pace;
    seconds -= need;
    t = s.to;
  }
  return t;
}
