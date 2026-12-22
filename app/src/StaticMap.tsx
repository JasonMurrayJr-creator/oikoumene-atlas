import { basemap, config, isCrossed, isPlaced, isRinged, priority, shortLabel, type CouncilRecord } from "./council-data";
import { palette, type MapProps } from "./CouncilMap";

/* A plain SVG map for browsers without WebGL. The view buttons, filters and list still work. */
const x = (lon: number) => lon * 10;
const y = (lat: number) => (-180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 10;
const line = (points: number[][]) => points.map(([lon, lat], i) => `${i ? "L" : "M"}${x(lon!).toFixed(2)},${y(lat!).toFixed(2)}`).join("");
const area = (polygons: number[][][][]) => polygons.flat().map((ring) => line(ring) + "Z").join("");
const LAND = area(basemap.land);
const LAKES = area(basemap.lakes);
const RIVERS = basemap.rivers.map(line).join("");

/* The same shapes as the live map: circle, square, open diamond, star, and a cross for deposed opponents. */
const STAR = Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  const r = i % 2 ? 4.4 : 10.5;
  return `${i ? "L" : "M"}${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
}).join("") + "Z";
const SHAPES = { A: "M-5.4,0a5.4,5.4 0 1 0 10.8,0a5.4,5.4 0 1 0 -10.8,0Z", B: "M-5,-5H5V5H-5Z", C: "M0,-7L7,0L0,7L-7,0Z" };
const shapeOf = (r: CouncilRecord) =>
  r.id === config.hostRecord ? STAR : SHAPES[r.location.tier] + (isCrossed(r) ? "M-3,-3L3,3M3,-3L-3,3" : "");

export function StaticMap({ records: all, colorOf, selected, showLabels, showRings, view, onSelect }: MapProps) {
  const records = all.filter(isPlaced);
  const p = palette();
  const [west, south, east, north] = view.bounds;
  const w = x(east) - x(west);
  const h = y(south) - y(north);
  const u = w / 900;
  const placed: [number, number][] = [];
  return (
    <div className="map">
      <svg data-testid="static-map" className="map-canvas" viewBox={`${x(west)} ${y(north)} ${w} ${h}`} role="group" aria-label="Map of the sees" style={{ background: p.sea }}>
        <path d={LAND} fill={p.land} stroke={p.edge} strokeWidth={u} fillRule="evenodd" />
        <path d={RIVERS} fill="none" stroke={p.water} strokeWidth={u} />
        <path d={LAKES} fill={p.sea} stroke={p.water} strokeWidth={u} fillRule="evenodd" />
        {[...records].sort((a, b) => priority(a) - priority(b)).map((r) => {
          const cx = x(r.location.lon);
          const cy = y(r.location.lat);
          const here = records.filter((o) => Math.hypot(x(o.location.lon) - cx, y(o.location.lat) - cy) < 14 * u).map((o) => o.id);
          return (
            <g key={r.id} className="static-see" onClick={() => onSelect(r.id, here)}>
              <circle cx={cx} cy={cy} r={14 * u} fill="transparent" />
              {(r.id === selected || (showRings && isRinged(r))) && <circle cx={cx} cy={cy} r={(r.id === selected ? 12 : 9) * u} fill="none" stroke={p.gold} strokeWidth={2 * u} />}
              <path d={shapeOf(r)} transform={`translate(${cx} ${cy}) scale(${u})`} fill={r.id === config.hostRecord ? p.gold : r.location.tier === "C" ? p.open : colorOf(r)} stroke={r.location.tier === "C" ? colorOf(r) : "#fff"} strokeWidth={r.location.tier === "C" ? 2 : 1} />
            </g>
          );
        })}
        {showLabels && [...records].sort((a, b) => priority(b) - priority(a)).map((r) => {
          const cx = x(r.location.lon);
          const cy = y(r.location.lat);
          if (placed.some(([a, b]) => Math.abs(a - cx) < 110 * u && Math.abs(b - cy) < 16 * u)) return null;
          placed.push([cx, cy]);
          return <text key={r.id} x={cx + 10 * u} y={cy + 4 * u} fontSize={13 * u} fill={p.text} stroke={p.halo} strokeWidth={3 * u} paintOrder="stroke">{shortLabel(r)}</text>;
        })}
      </svg>
      <p className="map-notice">This browser can't show the moving map, so this is a still version.</p>
    </div>
  );
}
