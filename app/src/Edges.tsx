import { extent, type Tiles, WIDE, WORLD, type View } from "./ground";

/* The painting ends somewhere. Its edges fade into the ground so that no straight line shows. */
export function Edges({ view: v, tiles = WIDE }: { view: View; tiles?: Tiles }) {
  const e = extent(tiles);
  const [x0, y0, x1, y1] = [e.x0 * v.k + v.left, e.y0 * v.k + v.top, e.x1 * v.k + v.left, e.y1 * v.k + v.top];
  const soft = 0.05 * v.k;
  const tall = { y: y0 - 2, height: y1 - y0 + 4, width: soft };
  const wide = { x: tiles === WORLD ? 0 : x0 - 2, width: tiles === WORLD ? v.width : x1 - x0 + 4, height: soft };
  return (
    <g className="edges">
      <defs>
        {[["east", 0, 0, 1, 0], ["west", 1, 0, 0, 0], ["south", 0, 0, 0, 1], ["north", 0, 1, 0, 0]].map(([id, a, b, c, d]) => (
          <linearGradient key={id} id={`edge-${id}`} x1={a} y1={b} x2={c} y2={d}><stop offset="0" stopColor="var(--sea)" stopOpacity="0" /><stop offset="0.9" stopColor="var(--sea)" /></linearGradient>
        ))}
      </defs>
      {/* The world has no side edges: it goes round. */}
      {tiles !== WORLD && <><rect {...tall} x={x1 - soft + 2} fill="url(#edge-east)" /><rect {...tall} x={x0 - 2} fill="url(#edge-west)" /></>}
      <rect {...wide} y={y1 - soft + 2} fill="url(#edge-south)" /><rect {...wide} y={y0 - 2} fill="url(#edge-north)" />
    </g>
  );
}
