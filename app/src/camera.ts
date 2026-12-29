import { extent, mercator, type Tiles, WIDE, WORLD, type View } from "./ground";

/* Where the view goes on the painted ground, for pages that move over it without MapLibre. */
export interface Pad { left: number; right: number; top: number; bottom: number }

/* All the spots, clear of the words, and never past the edge of the painting. */
export function frame(spots: [number, number][], width: number, height: number, pad: Pad, closest = 6.3, tiles: Tiles = WIDE): View {
  const at = spots.map(([lon, lat]) => mercator(lon, lat));
  const [xs, ys] = [at.map((p) => p[0]), at.map((p) => p[1])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [w, h] = [width - pad.left - pad.right, Math.max(140, height - pad.top - pad.bottom)];
  const e = extent(tiles);
  const least = tiles === WORLD ? 0 : Math.max(width / (e.x1 - e.x0), height / (e.y1 - e.y0));
  const k = Math.max(least, Math.min(w / (x1 - x0 || 1), h / (y1 - y0 || 1), 512 * 2 ** closest));
  return inside({ k, width, height, left: pad.left + w / 2 - ((x0 + x1) / 2) * k, top: pad.top + h / 2 - ((y0 + y1) / 2) * k }, tiles);
}

function inside(v: View, tiles: Tiles): View {
  /* The world goes round, and the sea goes on above and below it. */
  if (tiles === WORLD) return v;
  const e = extent(tiles);
  const hold = (at: number, low: number, high: number) => Math.min(-low * v.k, Math.max(at, -high * v.k));
  return { ...v, left: hold(v.left, e.x0, e.x1 - v.width / v.k), top: hold(v.top, e.y0, e.y1 - v.height / v.k) };
}

/* Part of the way from one view to another. The middle and the scale move together, so that the road stays straight. */
export function between(from: View, to: View, s: number, tiles: Tiles = WIDE): View {
  const mid = (v: View) => [(v.width / 2 - v.left) / v.k, (v.height / 2 - v.top) / v.k] as const;
  const [a, b] = [mid(from), mid(to)];
  const k = from.k * (to.k / from.k) ** s;
  /* The closer view takes up most of the distance, or a long zoom would sweep sideways at its end. */
  const part = Math.abs(to.k - from.k) < 1 ? s : (1 / k - 1 / from.k) / (1 / to.k - 1 / from.k);
  return inside({ ...to, k, left: to.width / 2 - (a[0] + (b[0] - a[0]) * part) * k, top: to.height / 2 - (a[1] + (b[1] - a[1]) * part) * k }, tiles);
}
export const ease = (t: number) => t * t * (3 - 2 * t);
export const progress = (p: number, from: number, to: number) => Math.min(1, Math.max(0, (p - from) / (to - from)));
