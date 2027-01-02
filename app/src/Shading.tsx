import { useEffect, useRef } from "react";
import land from "../data/geography/land.json";
import { mercator, type View } from "./ground";
import { cellsOf, type Level, type Town } from "./spread-model";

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

/* Small dots on a faint ground, where Christians were few. */
function dotted(g: CanvasRenderingContext2D, colour: string | CanvasPattern) {
  g.globalCompositeOperation = "source-over";
  g.fillStyle = colour;
  g.beginPath();
  for (let y = 0, row = 0; y < HEIGHT; y += 9, row++) for (let x = row % 2 ? 5.5 : 0; x < WIDTH; x += 11) { g.moveTo(x + 2.5, y); g.arc(x, y, 2.5, 0, 7); }
  g.fill();
}

const sheetOf = () => {
  const c = document.createElement("canvas");
  c.width = WIDTH;
  c.height = HEIGHT;
  return c;
};

/* `all` shapes the cells. `tint` gives the colours of one town, or none if it is not to be shaded. `level` says how strong to draw it. */
export function Shading({ view, all, tint, level, look }: { view: View; all: readonly Town[]; tint: (t: Town) => string[]; level: (t: Town) => Level; look: string }) {
  const sheet = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const paint = sheetOf();
    const specks = sheetOf();
    const s = specks.getContext("2d")!;
    const g = paint.getContext("2d")!;
    const groups = new Map<string, Path2D>();
    cellsOf(all).forEach((cell, i) => {
      const colours = tint(all[i]!).join(" ");
      const key = `${level(all[i]!)} ${colours}`;
      if (!colours || cell.length < 3) return;
      const path = groups.get(key) ?? new Path2D();
      groups.set(key, path);
      cell.forEach(([x, y], k) => path[k ? "lineTo" : "moveTo"]((x - X0) * SCALE, (y - Y0) * SCALE));
      path.closePath();
    });
    g.lineJoin = "round";
    for (const [key, path] of groups) {
      const [strength, a, b] = key.split(" ");
      const ink = b ? striped(a!, b) : a!;
      if (strength === "1") {
        s.save();
        s.clip(path);
        dotted(s, ink);
        s.restore();
      }
      g.globalAlpha = strength === "1" ? 0.2 : strength === "2" ? 0.58 : 1;
      g.fillStyle = g.strokeStyle = ink;
      g.fill(path);
      if (strength !== "3") continue;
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
    out.filter = "none";
    out.drawImage(specks, 0, 0);
    out.restore();
    // `look` stands for everything that decides the colours.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, look]);
  const size = view.k / SCALE;
  return <canvas ref={sheet} className="shading" width={WIDTH} height={HEIGHT} style={{ transform: `translate(${X0 * view.k + view.left}px, ${Y0 * view.k + view.top}px) scale(${size})` }} aria-hidden="true" />;
}
