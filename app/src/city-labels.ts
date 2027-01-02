/* Where the name of each place goes on a small map, so that no two names lie on each other or on a dot. */
export interface Spot { x: number; y: number; words: string; size: number; dot: number }
export interface Label { x: number; y: number; anchor: "start" | "middle" | "end" }
interface Box { x0: number; y0: number; x1: number; y1: number }

const over = (a: Box, b: Box) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

/* The names are placed in the order given, so the first gets the best spot. Each tries the right, the left, below and above, and then a little further off.
   A name that would still lie on another is left out, and its dot stays. */
export function placeLabels(spots: Spot[], ground: Box): (Label | null)[] {
  const dots = spots.map(({ x, y, dot }) => ({ x0: x - dot - 2, y0: y - dot - 2, x1: x + dot + 2, y1: y + dot + 2 }));
  const taken: Box[] = [];
  return spots.map((s, i) => {
    const wide = s.words.length * s.size * (s.dot > 6 ? 0.6 : 0.58);
    const gap = s.dot + 7;
    const low = s.size * 0.3;
    const tries: Label[] = [0, 11, -11, 20, -20, 30, -30].flatMap((dy) => [
      { x: gap, y: low + dy, anchor: "start" as const }, { x: -gap, y: low + dy, anchor: "end" as const },
    ]);
    for (const far of [0, 12, 24, 36]) tries.push({ x: 0, y: s.dot + s.size + 1 + far, anchor: "middle" }, { x: 0, y: -s.dot - 6 - far, anchor: "middle" });
    let best = tries[0]!;
    let least = Infinity;
    let bestBox: Box | undefined;
    tries.forEach((t, n) => {
      /* A name over or under its dot may slide along it to stay on the map. */
      if (t.anchor === "middle") t.x = Math.min(ground.x1 - wide / 2 - s.x, Math.max(ground.x0 + wide / 2 - s.x, 0));
      const x0 = s.x + t.x - (t.anchor === "end" ? wide : t.anchor === "middle" ? wide / 2 : 0);
      const box = { x0, y0: s.y + t.y - s.size * 0.8, x1: x0 + wide, y1: s.y + t.y + s.size * 0.25 };
      const off = wide * s.size - over(box, ground);
      const cost = off * 3 + taken.reduce((sum, b) => sum + over(box, b) * 6, 0) + dots.reduce((sum, d, j) => sum + (j === i ? 0 : over(box, d)), 0) + n * 2;
      if (cost < least) [least, best, bestBox] = [cost, t, box];
    });
    const room = { ...bestBox!, y0: bestBox!.y0 + s.size * 0.2, y1: bestBox!.y1 - s.size * 0.1 };
    if (i && taken.some((b) => over(room, b) > 4)) return null;
    taken.push(bestBox!);
    return best;
  });
}
