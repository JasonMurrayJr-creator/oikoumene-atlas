import shareFile from "../data/spread/share.json";
import rulesFile from "../data/spread/rules.json";
import built from "../data/site/spread.json";
import { mercator } from "./ground";
import type { Claim } from "./schema";
import { councilById } from "./site";

/* The towns with Christians from the first communities to 787, and the see each one looked to in a given year.
   The towns are made by scripts/make_spread_data.py. The rules are written by hand in data/spread/rules.json. */

export type Tier = "A" | "B" | "C";
export interface Town {
  id: string; name: string; modern: string; lat: number; lon: number; tier: Tier; zone: string; province: string | null; share: string;
  first: number; lists: [council: string, record: string][]; other?: string[]; hand?: boolean;
  early?: { by: number; source: string; locator: string; note?: string; doubt?: string };
}
interface Written { source: string; locator: string; says: string }
type Proofs = (string | Written)[];
export interface Seat { name: string; lat: number; lon: number; from?: number; left?: boolean }
export interface Church { id: string; name: string; short: string; under?: string; seat?: Seat; label?: { text: string; lat: number; lon: number }; dark: string; light: string; from: number; about: string; evidence: Proofs }
export interface Rule { from: number; who: string | null; text: string; evidence: Proofs; also?: string; disputed?: boolean; rival?: boolean }
export interface Moment { year: number; title: string; text: string; evidence: Proofs; council?: string }
export interface Tie { between: [string | Seat, string | Seat]; from: number; to: number; kind: "leads" | "apart" | "disputed"; title: string; text: string; evidence: Proofs }
/* How large a part of the people were Christian. 1: few, or not known. 2: many, but not the majority. 3: about half, or more. */
export type Level = 1 | 2 | 3;
export interface Stage { from: number; level: Level; text: string; evidence: Proofs }
interface Rank { from: number; order: string[]; text: string; evidence: Proofs }

const file = rulesFile as unknown as { churches: Church[]; rules: Record<string, Rule[]>; moments: Moment[]; ties: Tie[]; ranks: Rank[] };
export const { churches, rules, moments, ties, ranks } = file;
export const shares = new Map((shareFile as unknown as { id: string; stages: Stage[] }[]).map((r) => [r.id, r.stages]));
const data = built as unknown as { towns: Town[]; claims: Record<string, Claim> };
export const towns = data.towns;
export const churchById = new Map(churches.map((c) => [c.id, c]));
export const townById = new Map(towns.map((t) => [t.id, t]));

export const FIRST = 30;
export const LAST = 787;
/* Before Nicaea nothing says which see a town looked to. */
export const RULED = 325;
/* A town that no source names for this long is drawn hollow. */
export const SILENT = 150;

/* A statement of the atlas, or one written for this map, in the form that Proof shows. */
export const proofs = (list: Proofs): Claim[] => list.map((e, i) => (typeof e === "string" ? data.claims[e]! : {
  id: `claim:spread-${i}`, interpretation: null, assessment: "attested", status: "candidate",
  evidence: [{ source: e.source, locator: e.locator, says: e.says, role: "supports", access: "read" }],
} as unknown as Claim));

const yearOf = (council: string) => councilById.get(council)!.year;
export const seenBy = (t: Town, year: number) => Math.max(t.first, ...t.lists.map(([c]) => yearOf(c)).filter((y) => y <= year));
export const silent = (t: Town, year: number) => year - seenBy(t, year) > SILENT;
export const ruleOf = (t: Town, year: number): Rule | null => (year < RULED ? null : rules[t.zone]!.findLast((r) => r.from <= year) ?? null);
export const shareOf = (t: Town, year: number): Stage => shares.get(t.share)!.findLast((s) => s.from <= year)!;
export const upTo = (year: number) => towns.filter((t) => t.first <= year);
export const momentOf = (year: number) => moments.findLast((m) => m.year <= year);
export const tiesIn = (year: number) => ties.filter((t) => t.from <= year && year < t.to + (t.to === LAST ? 1 : 0));
/* The map changes only in these years, so the shading is worked out once for each. */
const changes = [...new Set([...towns.map((t) => t.first), ...Object.values(rules).flatMap((r) => r.map((x) => x.from)), ...[...shares.values()].flatMap((s) => s.map((x) => x.from)), RULED])].sort((a, b) => a - b);
export const stepOf = (year: number) => changes.findLast((y) => y <= year) ?? FIRST;

/* How many towns each church had on record, for every year in which the number could change. */
export interface Line { id: string | null; points: [year: number, count: number][] }
export const history: Line[] = [null, ...churches.map((c) => c.id)].map((id) => ({
  id,
  points: changes.map((y) => [y, upTo(y).filter((t) => { const r = ruleOf(t, y); return id === null ? !r?.who : r?.who === id; }).length]),
}));

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const index = towns.map((t) => ({ t, names: [t.name, ...(t.other ?? []), t.modern].map(plain) }));
export function search(query: string): Town[] {
  const q = plain(query.trim());
  if (!q) return [];
  const rank = (names: string[]) => (names[0]!.startsWith(q) ? 0 : names.some((n) => n.startsWith(q)) ? 1 : names.some((n) => n.includes(q)) ? 2 : 9);
  return index.map(({ t, names }) => ({ t, r: rank(names) })).filter((x) => x.r < 9).sort((a, b) => a.r - b.r || b.t.lists.length - a.t.lists.length).map((x) => x.t);
}

/* The shading. Each town colours the land up to REACH around it, but never past the halfway line to another town. */
export const REACH = 90;
const SIDES = 40;
type XY = [number, number];
export function cellsOf(list: readonly Town[]): XY[][] {
  const spots = list.map((t) => ({ p: mercator(t.lon, t.lat), r: REACH / 40075 / Math.cos((t.lat * Math.PI) / 180) }));
  const size = 0.016; // more than twice the widest reach, so that only the boxes next door matter
  const grid = new Map<string, number[]>();
  const box = (p: XY) => [Math.floor(p[0] / size), Math.floor(p[1] / size)] as const;
  spots.forEach(({ p }, i) => {
    const key = box(p).join();
    grid.set(key, [...(grid.get(key) ?? []), i]);
  });
  return spots.map(({ p, r }, i) => {
    let cell: XY[] = Array.from({ length: SIDES }, (_, k) => [p[0] + r * Math.cos((2 * Math.PI * k) / SIDES), p[1] + r * Math.sin((2 * Math.PI * k) / SIDES)]);
    const [cx, cy] = box(p);
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (const j of grid.get(`${x},${y}`) ?? []) {
      const q = spots[j]!.p;
      const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
      if (j === i || (!dx && !dy)) continue;
      const half = (dx * (p[0] + q[0]) + dy * (p[1] + q[1])) / 2;
      const over = (c: XY) => dx * c[0] + dy * c[1] - half;
      cell = cell.flatMap((a, k) => {
        const b = cell[(k + 1) % cell.length]!;
        const [u, v] = [over(a), over(b)];
        const cut: XY[] = u <= 0 !== v <= 0 ? [[a[0] + ((b[0] - a[0]) * u) / (u - v), a[1] + ((b[1] - a[1]) * u) / (u - v)]] : [];
        return u <= 0 ? [a, ...cut] : cut;
      });
    }
    return cell;
  });
}
