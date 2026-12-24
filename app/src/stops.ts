import points from "../data/site/points.json";
import sides from "../data/site/sides.json";
import { mercator } from "./ground";
import { councilById } from "./site";

/* What the map does at each stop of the opening scroll after Nicaea in 325. The words are in Journey.tsx. */
export type Spot = [lon: number, lat: number];
export const sees = points as unknown as Record<string, Spot[]>;

export const CONSTANTINOPLE: Spot = [28.9654, 41.0072];
const THESSALONICA: Spot = [22.95289, 40.62834];
const ATHOS: Spot = [24.32, 40.2];

export interface Road { x: number; y: number; hx: number; hy: number; bx: number; by: number; far: number; side: string }
export interface Stop {
  id: string; year: number;
  /* What has to be in sight: the south-west and the north-east corner. */
  box: [Spot, Spot];
  /* A phone is too narrow to show a long road at once, so it looks at one part of it and then at the next. */
  phone?: { from: number; box: [Spot, Spot] }[];
  names: { text: string; at: Spot; from: number; put?: "below" | "beside" }[];
  /* A council draws its bishops in. A saint has a road. */
  host?: Spot; roads?: Road[]; road?: Spot[];
}

export function roadsOf(id: string, host: Spot): Road[] {
  const [hx, hy] = mercator(...host);
  const side = (sides as Record<string, string>)[id];
  return sees[id]!.map(([lon, lat], i) => {
    const [x, y] = mercator(lon, lat);
    return { x, y, hx, hy, bx: (x + hx) / 2 + (hy - y) * 0.12, by: (y + hy) / 2 - Math.abs(hx - x) * 0.12, far: Math.hypot(x - hx, y - hy), side: side?.[i] ?? "s" };
  });
}
const council = (id: string, name: string, box: [Spot, Spot]): Stop => {
  const { host, year } = councilById.get(id)!;
  return { id, year, box, host, roads: roadsOf(id, host), names: [{ text: name, at: host, from: 0.1 }] };
};

export const stops: Stop[] = [
  council("constantinople-381", "Constantinople", [[24, 30.5], [40, 43]]),
  council("ephesus-431", "Ephesus", [[17, 29.5], [39.5, 43]]),
  council("chalcedon-451", "Chalcedon", [[20, 29], [40, 43.5]]),
  {
    id: "maximus", year: 662, box: [[7, 32], [43, 45]],
    phone: [{ from: 0, box: [[7, 35], [31, 43.5]] }, { from: 0.42, box: [[26, 38.5], [43.5, 44]] }],
    /* Only the roads that are not in dispute. The map of his life has the rest, with the open questions. */
    road: [[10.32306, 36.85306], [12.49169, 41.88987], CONSTANTINOPLE, [27.76529, 41.5727], CONSTANTINOPLE, [41.85, 43.1]],
    names: [
      { text: "Carthage", at: [10.32306, 36.85306], from: 0.12, put: "beside" }, { text: "Rome", at: [12.49169, 41.88987], from: 0.3 },
      { text: "Constantinople", at: CONSTANTINOPLE, from: 0.45, put: "below" }, { text: "Lazica", at: [41.85, 43.1], from: 0.78 },
    ],
  },
  council("nicaea-787", "Nicaea", [[14, 34.5], [39, 43]]),
  {
    id: "palamas", year: 1351, box: [[22, 39.2], [29.4, 41.6]], phone: [{ from: 0, box: [[21.3, 39.2], [30.6, 41.6]] }],
    road: [CONSTANTINOPLE, ATHOS, THESSALONICA, [22.20149, 40.52213], ATHOS, THESSALONICA, CONSTANTINOPLE, [25.0634, 39.8753], THESSALONICA, CONSTANTINOPLE],
    names: [
      { text: "Constantinople", at: CONSTANTINOPLE, from: 0.12 }, { text: "Mount Athos", at: ATHOS, from: 0.2, put: "below" },
      { text: "Thessalonica", at: THESSALONICA, from: 0.28 }, { text: "Lemnos", at: [25.0634, 39.8753], from: 0.66, put: "beside" },
    ],
  },
];

/* Scrolling is counted in lengths of the first part, which is the opening and Nicaea. */
const LENGTH = 0.36;
export const startOf = (i: number) => 1 + i * LENGTH;
export const CLOSE = startOf(stops.length);
export const TOTAL = CLOSE + 0.3;
/* How far a stop has come, from 0 where it begins to 1 where the next one does. */
export const within = (i: number, p: number) => (p - startOf(i)) / LENGTH;
