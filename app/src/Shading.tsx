import { useEffect, useRef } from "react";
import land from "../data/geography/land.json";
import { mercator, type View } from "./ground";
import { cellsOf, type Town } from "./spread-model";

/* The soft colour around the towns. It is painted once for each step in time and then moves with the map.
   It is our drawing: no source gives these edges. */
const [X0, Y0] = mercator(-13, 60);
const [X1, Y1] = mercator(64, 9);
const WIDTH = 2400;
const SCALE = WIDTH / (X1 - X0);
const HEIGHT = Math.round((Y1 - Y0) * SCALE);

let coast: Path2D | null = null;
function ground() {
  if (coast) return coast;
  coast = new Path2D();
  for (const ring of land as number[][]) {
    for (let i = 0; i < ring.length; i += 2) {
      const [x, y] = mercator(ring[i]!, ring[i + 1]!);
      coast[i ? "lineTo" : "moveTo"]((x - X0) * SCALE, (y - Y0) * SCALE);
    }
    coast.closePath();
  }
  return coast;
}

/* Two colours side by side where two sees claimed a town. */
function striped(a: string, b: string): CanvasPattern {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 48;
  const g = tile.getContext("2d")!;
  g.fillStyle = a;
  g.fillRect(0, 0, 48, 48);
  g.strokeStyle = b;
  g.lineWidth = 17;
  g.beginPath();
  for (const d of [-48, 0, 48]) { g.moveTo(d - 12, 60); g.lineTo(d + 60, -12); }
  g.stroke();
  return g.createPattern(tile, "repeat")!;
}

/* `all` shapes the cells. `tint` gives the colours of one town, or none if it is not to be shaded. */
export function Shading({ view, all, tint, look }: { view: View; all: readonly Town[]; tint: (t: Town) => string[]; look: string }) {
  const sheet = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const paint = document.createElement("canvas");
    paint.width = WIDTH;
    paint.height = HEIGHT;
    const g = paint.getContext("2d")!;
    const groups = new Map<string, Path2D>();
    cellsOf(all).forEach((cell, i) => {
      const key = tint(all[i]!).join(" ");
      if (!key || cell.length < 3) return;
      const path = groups.get(key) ?? new Path2D();
      groups.set(key, path);
      cell.forEach(([x, y], k) => path[k ? "lineTo" : "moveTo"]((x - X0) * SCALE, (y - Y0) * SCALE));
      path.closePath();
    });
    g.lineJoin = "round";
    for (const [key, path] of groups) {
      const [a, b] = key.split(" ");
      g.fillStyle = g.strokeStyle = b ? striped(a!, b) : a!;
      g.fill(path);
      /* Without this line the cells of one colour would show as tiles. */
      g.lineWidth = 1.2;
      g.stroke(path);
    }
    /* Soft at the edges, and only on land. A browser that cannot blur shows the plain edge. */
    const out = sheet.current!.getContext("2d")!;
    out.clearRect(0, 0, WIDTH, HEIGHT);
    out.save();
    out.clip(ground(), "evenodd");
    out.filter = "blur(5px)";
    out.drawImage(paint, 0, 0);
    out.restore();
    // `look` stands for everything that decides the colours.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, look]);
  const size = view.k / SCALE;
  return <canvas ref={sheet} className="shading" width={WIDTH} height={HEIGHT} style={{ transform: `translate(${X0 * view.k + view.left}px, ${Y0 * view.k + view.top}px) scale(${size})` }} aria-hidden="true" />;
}
