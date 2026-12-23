import type { Council, Point, Stay } from "./atlas-data";

export const SPEEDS = [{ rate: 0.5, label: "Slow" }, { rate: 1, label: "Normal" }, { rate: 2, label: "Fast" }];

/* About four words a second, and never less than four seconds. */
const reading = (text: string) => Math.max(4, 1.5 + text.split(" ").length / 4);
/* Every road is slow enough to follow by eye, and a long one takes longer. */
const road = (a: Point, b: Point) => Math.min(6, 2 + Math.hypot((b.lon - a.lon) * 0.76, b.lat - a.lat));

interface Stretch { from: number; to: number; seconds: number }

/* Time passes at an even pace, `pace` years a second. Only stays too short to read at that pace, such as a week in captivity, take longer. */
export function playback(route: Stay[], councils: Council[], { first, last }: { first: number; last: number }, pace: number) {
  const stretch = (from: number, to: number, least: number): Stretch => ({ from, to, seconds: Math.max((to - from) / pace, least) });
  const stretches = route.flatMap((s, i) => {
    const next = route[i + 1];
    return [stretch(Math.max(s.time.from, first), s.time.to, reading(s.claim.evidence[0]!.says)), ...(next ? [stretch(s.time.to, next.time.from, road(s.place as Point, next.place as Point))] : [])];
  }).filter((s) => s.to > s.from);
  stretches.push(stretch(stretches.at(-1)!.to, last, 0));

  /* Every arrival of the saint and every council. Two that fall together count once, at the later one, so that both can be seen. */
  const events = [...route.map((s) => s.time.from), ...councils.map((c) => c.time.from)]
    .filter((t) => t > first)
    .sort((a, b) => a - b)
    .filter((t, i, all) => i === all.length - 1 || all[i + 1]! - t > 0.015);
  const nextEvent = (t: number) => events.find((e) => e > t + 0.005);
  const previousEvent = (t: number) => events.findLast((e) => e < t - 0.005);

  /* The moment reached after some seconds of play. It never jumps over a stay, however short. */
  function advance(t: number, seconds: number): number {
    for (const s of stretches) {
      if (t >= s.to) continue;
      const rate = (s.to - s.from) / s.seconds;
      const need = (s.to - t) / rate;
      if (seconds < need) return t + seconds * rate;
      seconds -= need;
      t = s.to;
    }
    return t;
  }

  return { events, nextEvent, previousEvent, advance };
}
