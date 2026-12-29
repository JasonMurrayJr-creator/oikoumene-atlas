/* The painted ground that every map of the site stands on, and how a place finds its spot on it.
   It knows nothing of MapLibre, so the home page can use it without loading that library. */
import wideDark from "./relief/wide-dark.webp";
import wideLight from "./relief/wide-light.webp";
import worldDark from "./relief/world-dark.webp";
import worldLight from "./relief/world-light.webp";
import reliefDark from "./relief/relief-dark.webp";
import reliefLight from "./relief/relief-light.webp";

export const wide = { dark: wideDark, light: wideLight };
export const world = { dark: worldDark, light: worldLight };
export const relief = { dark: reliefDark, light: reliefLight };
export const theme = (): "dark" | "light" => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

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

/* The three paintings lie one on the other, the closest on top. They cover whole tiles: [zoom, first column, first row, columns, rows]. */
export const WIDE = [6, 25, 18, 19, 13] as const;
export const RELIEF = [7, 66, 44, 16, 10] as const;
export const AEGEAN = [9, 286, 189, 14, 8] as const;
/* Lies under the others, only on the maps of councils that drew bishops from every continent. */
export const WORLD = [4, 0, 2, 16, 10] as const;
export type Tiles = typeof WORLD | typeof WIDE | typeof RELIEF | typeof AEGEAN;
export const extent = ([z, x, y, w, h]: Tiles) => ({ x0: x / 2 ** z, y0: y / 2 ** z, x1: (x + w) / 2 ** z, y1: (y + h) / 2 ** z });
export const lngLat = (x: number, y: number): [number, number] => [x * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI];
export const corners = (tiles: Tiles) => {
  const { x0, y0, x1, y1 } = extent(tiles);
  return [lngLat(x0, y0), lngLat(x1, y0), lngLat(x1, y1), lngLat(x0, y1)] as [[number, number], [number, number], [number, number], [number, number]];
};
export const spotOf = (v: View) => {
  const [lon, lat] = lngLat((v.width / 2 - v.left) / v.k, (v.height / 2 - v.top) / v.k);
  return { lon, lat, zoom: Math.log2(v.k / 512) };
};
