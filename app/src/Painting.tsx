import { extent, type Tiles, type View } from "./ground";

/* One of the painted reliefs, laid where the view needs it. */
export function Painting({ view: v, tiles, src }: { view: View; tiles: Tiles; src: string }) {
  const e = extent(tiles);
  const w = 1000;
  const scale = ((e.x1 - e.x0) * v.k) / w;
  return <img src={src} alt="" draggable={false} style={{ width: w, height: (w * (e.y1 - e.y0)) / (e.x1 - e.x0), transform: `translate(${e.x0 * v.k + v.left}px, ${e.y0 * v.k + v.top}px) scale(${scale})` }} />;
}
