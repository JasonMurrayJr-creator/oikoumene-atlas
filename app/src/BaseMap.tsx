import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Map as MapLibre, setWorkerUrl, type StyleSpecification } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import lines from "../data/geography/atlas-lines.json";
import wideDark from "./relief/wide-dark.webp";
import wideLight from "./relief/wide-light.webp";
import reliefDark from "./relief/relief-dark.webp";
import reliefLight from "./relief/relief-light.webp";
import aegeanDark from "./relief/aegean-dark.webp";
import aegeanLight from "./relief/aegean-light.webp";

setWorkerUrl(workerUrl);

/* Mercator positions run from 0 to 1. On screen: x = k * mercatorX + left. */
export interface View { k: number; left: number; top: number; width: number; height: number }
export const mercator = (lon: number, lat: number): [number, number] => [
  (lon + 180) / 360,
  0.5 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / (2 * Math.PI),
];
export const onScreen = (v: View, p: { lon: number; lat: number }): [number, number] => {
  const [x, y] = mercator(p.lon, p.lat);
  return [x * v.k + v.left, y * v.k + v.top];
};

export type Box = [west: number, south: number, east: number, north: number];
export interface Padding { left: number; right: number; top: number; bottom: number }
export type Target = { bounds: Box; maxZoom?: number } | { spot: { lon: number; lat: number; zoom: number } };

/* The three paintings lie one on the other, the closest on top. They cover whole tiles: [zoom, first column, first row, columns, rows]. */
const WIDE = [6, 25, 18, 19, 13] as const;
const RELIEF = [7, 66, 44, 16, 10] as const;
const AEGEAN = [9, 286, 189, 14, 8] as const;
type Tiles = typeof WIDE | typeof RELIEF | typeof AEGEAN;
const extent = ([z, x, y, w, h]: Tiles) => ({ x0: x / 2 ** z, y0: y / 2 ** z, x1: (x + w) / 2 ** z, y1: (y + h) / 2 ** z });
const lngLat = (x: number, y: number): [number, number] => [x * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI];
const corners = (tiles: Tiles) => {
  const { x0, y0, x1, y1 } = extent(tiles);
  return [lngLat(x0, y0), lngLat(x1, y0), lngLat(x1, y1), lngLat(x0, y1)] as [[number, number], [number, number], [number, number], [number, number]];
};
export const spotOf = (v: View) => {
  const [lon, lat] = lngLat((v.width / 2 - v.left) / v.k, (v.height / 2 - v.top) / v.k);
  return { lon, lat, zoom: Math.log2(v.k / 512) };
};
const LIMITS: Box = [-46, 6.5, 67, 71];
/* Far enough out to see Trier and Upper Egypt at once on a phone. */
const FARTHEST = 2.4;

const isLight = () => document.documentElement.dataset.theme === "light";
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function style(): StyleSpecification {
  const light = isLight();
  const shape = (coordinates: number[][][]) => ({ type: "geojson" as const, data: { type: "Feature" as const, properties: {}, geometry: { type: "MultiLineString" as const, coordinates } } });
  return {
    version: 8,
    sources: {
      wide: { type: "image", url: new URL(light ? wideLight : wideDark, location.href).href, coordinates: corners(WIDE) },
      relief: { type: "image", url: new URL(light ? reliefLight : reliefDark, location.href).href, coordinates: corners(RELIEF) },
      aegean: { type: "image", url: new URL(light ? aegeanLight : aegeanDark, location.href).href, coordinates: corners(AEGEAN) },
      coast: shape(lines.coast),
      rivers: shape(lines.rivers),
    },
    layers: [
      { id: "ground", type: "background", paint: { "background-color": light ? "#c8d2c6" : "#0a1522" } },
      { id: "wide", type: "raster", source: "wide", paint: { "raster-fade-duration": 0 } },
      { id: "relief", type: "raster", source: "relief", paint: { "raster-fade-duration": 0 } },
      { id: "aegean", type: "raster", source: "aegean", minzoom: 5.6, paint: { "raster-fade-duration": 0, "raster-opacity": ["interpolate", ["linear"], ["zoom"], 5.7, 0, 6.5, 1] } },
      { id: "rivers", type: "line", source: "rivers", paint: { "line-color": light ? "#6f97a0" : "#41738c", "line-width": 0.8, "line-opacity": 0.6 } },
      { id: "coast-glow", type: "line", source: "coast", paint: { "line-color": light ? "#5b4a2c" : "#e9d9ac", "line-width": 5, "line-blur": 5, "line-opacity": light ? 0.18 : 0.22 } },
      { id: "coast", type: "line", source: "coast", paint: { "line-color": light ? "#5b4a2c" : "#e9dcb8", "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.6, 8, 1.3], "line-opacity": 0.85 } },
    ],
  };
}

function supportsWebGL() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

/* `seen` always holds the latest view, so that a link can say where the map was. */
interface Props { target: Target; padding: Padding; seen: RefObject<View | null>; onBackground: () => void; children: (view: View) => ReactNode }

/* Paints the land and sea, and hands every movement to the drawing on top. */
export function BaseMap(props: Props) {
  const [failed, setFailed] = useState(() => !supportsWebGL());
  return failed ? <PaintedMap {...props} /> : <LiveMap {...props} onFail={() => setFailed(true)} />;
}

function LiveMap({ target, padding, seen, onBackground, children, onFail }: Props & { onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  seen.current = view;
  const latest = useRef({ target, padding, onBackground });
  latest.current = { target, padding, onBackground };

  useEffect(() => {
    let m: MapLibre;
    try {
      m = new MapLibre({
        container: box.current!, style: style(), ...("spot" in target ? { center: [target.spot.lon, target.spot.lat] as [number, number], zoom: target.spot.zoom } : { bounds: target.bounds, fitBoundsOptions: { padding, maxZoom: target.maxZoom } }),
        minZoom: FARTHEST, maxZoom: 9.6, maxBounds: LIMITS, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false,
      });
    } catch {
      onFail();
      return;
    }
    map.current = m;
    m.touchZoomRotate.disableRotation();
    m.keyboard.disableRotation();
    m.getCanvas().setAttribute("aria-label", "Map of the Mediterranean world. Search and the panels hold the same records.");
    const read = () => {
      const k = 512 * 2 ** m.getZoom();
      const middle = m.project([0, 0]);
      setView({ k, left: middle.x - k / 2, top: middle.y - k / 2, width: box.current!.clientWidth, height: box.current!.clientHeight });
    };
    read();
    m.on("move", read);
    m.on("resize", read);
    m.on("click", (e) => {
      if (e.originalEvent.target === m.getCanvas()) latest.current.onBackground();
    });
    const theme = () => m.setStyle(style(), { diff: false });
    window.addEventListener("themechange", theme);
    const plate = document.createElement("div");
    plate.className = "plate";
    m.getCanvasContainer().append(plate);
    setLayer(plate);
    return () => {
      window.removeEventListener("themechange", theme);
      m.remove();
      map.current = null;
    };
    // The map is made once. Later changes of target are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const duration = still() ? 0 : 1100;
    if ("spot" in target) map.current?.easeTo({ center: [target.spot.lon, target.spot.lat], zoom: target.spot.zoom, duration });
    else map.current?.fitBounds(target.bounds, { padding: latest.current.padding, maxZoom: target.maxZoom ?? 8, duration });
  }, [target]);

  return (
    <>
      <div ref={box} className="base" data-testid="atlas-map" />
      {layer && view && createPortal(children(view), layer)}
      <Zoom by={(step) => map.current?.easeTo({ zoom: map.current.getZoom() + step, duration: still() ? 0 : 300 })} />
    </>
  );
}

function Zoom({ by }: { by: (step: number) => void }) {
  return (
    <div className="zoom-pair">
      <button type="button" aria-label="Zoom in" onClick={() => by(0.8)}>+</button>
      <button type="button" aria-label="Zoom out" onClick={() => by(-0.8)}>−</button>
    </div>
  );
}

/* For browsers without WebGL: the same painting as a plain picture, with the same drawing on top. */
function PaintedMap({ target, padding, seen, onBackground, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View | null>(null);
  const [light, setLight] = useState(isLight);
  seen.current = view;
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  useEffect(() => {
    const theme = () => setLight(isLight());
    window.addEventListener("themechange", theme);
    return () => window.removeEventListener("themechange", theme);
  }, []);

  useEffect(() => {
    const { clientWidth: width, clientHeight: height } = box.current!;
    if ("spot" in target) {
      const k = 512 * 2 ** target.spot.zoom;
      const [x, y] = mercator(target.spot.lon, target.spot.lat);
      setView({ k, width, height, left: width / 2 - x * k, top: height / 2 - y * k });
      return;
    }
    const [x0, y1] = mercator(target.bounds[0], target.bounds[1]);
    const [x1, y0] = mercator(target.bounds[2], target.bounds[3]);
    const wide = Math.max(80, width - padding.left - padding.right);
    const high = Math.max(80, height - padding.top - padding.bottom);
    const k = Math.min(wide / (x1 - x0), high / (y1 - y0), 512 * 2 ** (target.maxZoom ?? 8));
    setView({ k, width, height, left: padding.left + wide / 2 - (k * (x0 + x1)) / 2, top: padding.top + high / 2 - (k * (y0 + y1)) / 2 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  const zoom = (step: number) =>
    setView((v) => {
      if (!v) return v;
      const k = Math.min(512 * 2 ** 9.6, Math.max(512 * 2 ** FARTHEST, v.k * 2 ** step));
      const f = k / v.k;
      return { ...v, k, left: v.width / 2 - (v.width / 2 - v.left) * f, top: v.height / 2 - (v.height / 2 - v.top) * f };
    });
  const painting = (tiles: Tiles, src: string) => {
    const e = extent(tiles);
    return view && <img src={src} alt="" draggable={false} style={{ left: e.x0 * view.k + view.left, top: e.y0 * view.k + view.top, width: (e.x1 - e.x0) * view.k, height: (e.y1 - e.y0) * view.k }} />;
  };
  return (
    <>
      <div
        ref={box} className="base painted" data-testid="painted-map"
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, moved: false }; }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !e.buttons) return;
          const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
          if (!d.moved && Math.hypot(dx, dy) < 5) return;
          drag.current = { x: e.clientX, y: e.clientY, moved: true };
          setView((v) => v && { ...v, left: v.left + dx, top: v.top + dy });
        }}
        onClick={(e) => { if (!drag.current?.moved && (e.target as HTMLElement).tagName === "IMG") onBackground(); }}
      >
        {painting(WIDE, light ? wideLight : wideDark)}
        {painting(RELIEF, light ? reliefLight : reliefDark)}
        {painting(AEGEAN, light ? aegeanLight : aegeanDark)}
        <div className="plate">{view && children(view)}</div>
      </div>
      <Zoom by={zoom} />
    </>
  );
}
