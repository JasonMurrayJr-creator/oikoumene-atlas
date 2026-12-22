import { useEffect, useRef, useState } from "react";
import { GeoJSONSource, Map as MapLibre, setWorkerUrl, type ExpressionSpecification, type StyleSpecification } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import { basemap, config, isCrossed, isPlaced, isRinged, priority, shortLabel, type Bounds, type CouncilRecord } from "./council-data";
import { StaticMap } from "./StaticMap";

setWorkerUrl(workerUrl);

export interface MapProps {
  records: CouncilRecord[];
  colorOf: (r: CouncilRecord) => string;
  selected: string;
  showLabels: boolean;
  showRings: boolean;
  view: { bounds: Bounds };
  onSelect: (id: string, nearby: string[]) => void;
}

export interface Palette { sea: string; coast: string; land: string; edge: string; water: string; grid: string; name: string; seaName: string; text: string; halo: string; gold: string; open: string }

export const palettes: Record<"dark" | "light", Palette> = {
  dark: { sea: "#0f1b28", coast: "#1c3145", land: "#1a2938", edge: "#b9a985", water: "#37556d", grid: "#22374a", name: "#8b97a3", seaName: "#5e819b", text: "#f1ead9", halo: "#0f1b28", gold: "#e3bd6b", open: "#0f1b28" },
  light: { sea: "#d9e2e2", coast: "#c3d1d3", land: "#f5efe1", edge: "#7a6b52", water: "#8fb0bd", grid: "#c2cfd0", name: "#75684f", seaName: "#4f7385", text: "#221b15", halo: "#f8f3e7", gold: "#a8741a", open: "#fdf9f0" },
};
export const palette = () => palettes[document.documentElement.dataset.theme === "light" ? "light" : "dark"];

const collection = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features });
const feature = (geometry: GeoJSON.Geometry, properties = {}): GeoJSON.Feature => ({ type: "Feature", geometry, properties });

const land = feature({ type: "MultiPolygon", coordinates: basemap.land });
const lakes = feature({ type: "MultiPolygon", coordinates: basemap.lakes });
const rivers = feature({ type: "MultiLineString", coordinates: basemap.rivers });
const grid = feature({
  type: "MultiLineString",
  coordinates: [
    ...Array.from({ length: 13 }, (_, i) => [[-10 + i * 5, 20], [-10 + i * 5, 55]]),
    ...Array.from({ length: 7 }, (_, i) => [[-12, 25 + i * 5], [52, 25 + i * 5]]),
  ],
});
const names = collection(config.mapNames.map((n) => feature({ type: "Point", coordinates: n.at }, { text: n.text, sea: n.sea ?? false })));

/* Without a "glyphs" address MapLibre draws text with the page's own fonts. */
const SERIF = ['"Source Serif 4 Variable"', "Georgia", "serif"];

function style(p: Palette): StyleSpecification {
  return {
    version: 8,
    sources: {
      land: { type: "geojson", data: land },
      lakes: { type: "geojson", data: lakes },
      rivers: { type: "geojson", data: rivers },
      grid: { type: "geojson", data: grid },
      names: { type: "geojson", data: names },
      sees: { type: "geojson", data: collection([]) },
    },
    layers: [
      { id: "sea", type: "background", paint: { "background-color": p.sea } },
      { id: "grid", type: "line", source: "grid", paint: { "line-color": p.grid, "line-width": 0.7 } },
      { id: "coast", type: "line", source: "land", paint: { "line-color": p.coast, "line-width": 7, "line-blur": 3 } },
      { id: "land", type: "fill", source: "land", paint: { "fill-color": p.land } },
      { id: "edge", type: "line", source: "land", paint: { "line-color": p.edge, "line-width": 0.9 } },
      { id: "rivers", type: "line", source: "rivers", paint: { "line-color": p.water, "line-width": 0.8 } },
      { id: "lakes", type: "fill", source: "lakes", paint: { "fill-color": p.sea, "fill-outline-color": p.water } },
      {
        id: "names", type: "symbol", source: "names",
        layout: { "text-field": ["get", "text"], "text-font": SERIF, "text-size": 14, "text-letter-spacing": 0.12, "text-max-width": 9 },
        paint: { "text-color": ["case", ["get", "sea"], p.seaName, p.name], "text-halo-color": p.halo, "text-halo-width": 1 },
      },
      { id: "selected", type: "circle", source: "sees", filter: ["get", "selected"], paint: { "circle-radius": 15, "circle-color": p.gold, "circle-opacity": 0.22, "circle-stroke-color": p.gold, "circle-stroke-width": 2 } },
      { id: "rings", type: "circle", source: "sees", filter: ["get", "ringed"], paint: { "circle-radius": 9.5, "circle-opacity": 0, "circle-stroke-color": p.gold, "circle-stroke-width": 1.6 } },
      { id: "sees", type: "symbol", source: "sees", layout: { "icon-image": ["get", "icon"], "icon-allow-overlap": true, "icon-ignore-placement": true, "symbol-sort-key": ["get", "priority"], "symbol-z-order": "source" } },
      {
        id: "labels", type: "symbol", source: "sees",
        layout: {
          "text-field": ["get", "label"], "text-font": SERIF, "text-size": 14, "text-padding": 3, "text-justify": "auto",
          "text-variable-anchor": ["left", "right", "top", "bottom"], "text-radial-offset": 0.8,
          "symbol-sort-key": ["-", 0, ["case", ["get", "selected"], 999, ["get", "priority"]]] as ExpressionSpecification,
        },
        paint: { "text-color": ["case", ["get", "selected"], p.gold, p.text], "text-halo-color": p.halo, "text-halo-width": 1.6 },
      },
    ],
  };
}

/* The shape shows how sure the location is, so colour is never the only signal. */
function drawIcon(shape: string, color: string, p: Palette): ImageData {
  const scale = 2;
  const size = 26 * scale;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  c.scale(scale, scale);
  c.translate(13, 13);
  c.lineWidth = 1.2;
  c.strokeStyle = "#fff";
  c.fillStyle = color;
  c.beginPath();
  if (shape === "host") {
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 4.4 : 10.5;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      c.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    c.closePath();
    c.fillStyle = p.gold;
  } else if (shape.startsWith("A")) c.arc(0, 0, 5.4, 0, 7);
  else if (shape.startsWith("B")) c.rect(-5, -5, 10, 10);
  else {
    c.moveTo(0, -7); c.lineTo(7, 0); c.lineTo(0, 7); c.lineTo(-7, 0); c.closePath();
    c.fillStyle = p.open;
    c.strokeStyle = color;
    c.lineWidth = 2.2;
  }
  c.fill();
  c.stroke();
  if (shape.endsWith("x")) {
    c.beginPath();
    c.strokeStyle = "#fff";
    c.lineWidth = 1.6;
    c.moveTo(-3, -3); c.lineTo(3, 3); c.moveTo(3, -3); c.lineTo(-3, 3);
    c.stroke();
  }
  return c.getImageData(0, 0, size, size);
}

function supportsWebGL() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

export function CouncilMap(props: MapProps) {
  const [failed, setFailed] = useState(() => !supportsWebGL());
  return failed ? <StaticMap {...props} /> : <LiveMap {...props} onFail={() => setFailed(true)} />;
}

function LiveMap(props: MapProps & { onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const [tip, setTip] = useState<{ x: number; y: number; ids: string[] } | null>(null);

  const draw = useRef(() => {
    const m = map.current;
    const source = m?.getSource("sees") as GeoJSONSource | undefined;
    if (!m || !source) return;
    const { records, colorOf, selected, showLabels, showRings } = latest.current;
    const p = palette();
    source.setData(
      collection(
        records.filter(isPlaced).sort((a, b) => priority(a) - priority(b)).map((r) => {
          const color = colorOf(r);
          const shape = r.id === config.hostRecord ? "host" : r.location.tier + (isCrossed(r) ? "x" : "");
          const icon = `${shape} ${color}`;
          if (!m.hasImage(icon)) m.addImage(icon, drawIcon(shape, color, p), { pixelRatio: 2 });
          return feature(
            { type: "Point", coordinates: [r.location.lon, r.location.lat] },
            { id: r.id, icon, label: shortLabel(r), priority: priority(r), selected: r.id === selected, ringed: isRinged(r) },
          );
        }),
      ),
    );
    m.setLayoutProperty("labels", "visibility", showLabels ? "visible" : "none");
    m.setLayoutProperty("rings", "visibility", showRings ? "visible" : "none");
  }).current;

  useEffect(() => {
    let gone = false;
    let m: MapLibre | undefined;
    const theme = () => m?.setStyle(style(palette()), { diff: false });
    document.fonts.load("14px 'Source Serif 4 Variable'").catch(() => {}).then(() => {
      if (gone || !box.current) return;
      try {
        m = new MapLibre({
          container: box.current, style: style(palette()), bounds: latest.current.view.bounds, fitBoundsOptions: { padding: 30 },
          minZoom: 2.5, maxZoom: 11, maxBounds: [2, 26, 56, 54], attributionControl: false, dragRotate: false, pitchWithRotate: false,
        });
      } catch {
        latest.current.onFail();
        return;
      }
      map.current = m;
      m.touchZoomRotate.disableRotation();
      m.on("style.load", draw);
      m.getCanvas().setAttribute("aria-label", "Map of the sees. The same records are in the list view.");

      /* Everything within reach of a finger, nearest first. */
      const near = (x: number, y: number, reach: number) => {
        const hits = latest.current.records
          .filter(isPlaced)
          .map((r) => {
            const q = m!.project([r.location.lon, r.location.lat]);
            return { id: r.id, d: Math.hypot(q.x - x, q.y - y) };
          })
          .filter((h) => h.d <= reach);
        return hits.sort((a, b) => a.d - b.d || priority(find(b.id)) - priority(find(a.id))).map((h) => h.id);
      };
      const find = (id: string) => latest.current.records.find((r) => r.id === id)!;
      m.on("click", (e) => {
        const ids = near(e.point.x, e.point.y, 18);
        if (ids[0]) latest.current.onSelect(ids[0], ids);
      });
      m.on("mousemove", (e) => {
        const ids = near(e.point.x, e.point.y, 12);
        m!.getCanvas().style.cursor = ids.length ? "pointer" : "";
        setTip(ids.length ? { x: e.point.x, y: e.point.y, ids } : null);
      });
      m.on("mouseout", () => setTip(null));
      m.on("movestart", () => setTip(null));
      window.addEventListener("themechange", theme);
    });
    return () => {
      gone = true;
      window.removeEventListener("themechange", theme);
      m?.remove();
      map.current = null;
    };
  }, [draw]);

  useEffect(draw, [draw, props.records, props.colorOf, props.selected, props.showLabels, props.showRings]);

  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    map.current?.fitBounds(props.view.bounds, { padding: 30, maxZoom: 9, duration: still ? 0 : 700 });
  }, [props.view]);

  const first = tip && props.records.find((r) => r.id === tip.ids[0]);
  const width = box.current?.clientWidth ?? 0;
  return (
    <div className="map">
      <div ref={box} className="map-canvas" data-testid="live-map" />
      <div className="zoom">
        <button type="button" aria-label="Zoom in" onClick={() => map.current?.zoomIn()}>+</button>
        <button type="button" aria-label="Zoom out" onClick={() => map.current?.zoomOut()}>−</button>
      </div>
      {tip && first && (
        <div className="tip" style={{ left: Math.min(tip.x + 14, Math.max(0, width - 270)), top: tip.y + 14 }}>
          <b>{first.see.name}</b>
          <span>{first.person.name}, {first.rank.toLowerCase()}</span>
          <span>{first.see.province}, tier {first.location.tier}</span>
          {first.dispute.note && <span>{first.dispute.note}</span>}
          {tip.ids.length > 1 && <span>{tip.ids.length} records here</span>}
        </div>
      )}
    </div>
  );
}
