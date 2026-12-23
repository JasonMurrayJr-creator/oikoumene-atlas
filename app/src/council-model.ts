import { applyCorrections, type Correction } from "./corrections";

/* A council page is made from three things: the converted records, what has been corrected in them since,
   and a file in data/councils that says how to show them. Nothing here belongs to one council. */

export type When = { field: string; is?: string | boolean; has?: string; any?: boolean };
interface Shade { label: string; dark: string; light: string }
export interface Group extends Shade { when?: When }
export interface Coloring { id: string; label: string; groups: Group[] }
export interface Ring extends Shade { dashed?: boolean; when: When }
export type Bounds = [west: number, south: number, east: number, north: number];

export interface CouncilConfig {
  id: string; event: string; title: string; when: string; where: string; host: string;
  represented: string; list: string; basis: string;
  numbers: [string, string][]; facts: [string, string][];
  regions: { label: string; field: string };
  /* The field that says how a person stood at the council. */
  standing: string;
  badges: { when: When; text: string }[];
  filters: { id: string; label: string; when: When }[];
  colorings: Coloring[];
  rings: Ring[];
  crossed: When;
  weights: { weight: number; when: When }[];
  foremost: string[];
  shortLabels: Record<string, string>;
  people: Record<string, { text: string; href: string }>;
  links: { text: string; href: string }[];
  views: { id: string; label: string; bounds: Bounds }[];
  mapNames: { text: string; at: [number, number]; sea?: boolean }[];
}

export interface CouncilRecord {
  id: string;
  person: { name: string; name_original: string | null };
  rank: string;
  dispute: { note: string | null };
  see: { name: string; variants: string | null; province: string };
  primary_language: string;
  location: {
    modern_locality: string | null; modern_country: string | null; lat: number | null; lon: number | null;
    pleiades_id: string | null; barrington_ref: string | null; tier: "A" | "B" | "C"; tier_label: string;
  };
  sources: { text: string };
  notes: string | null;
}
export type PlacedRecord = CouncilRecord & { location: { lat: number; lon: number } };
export const isPlaced = (r: CouncilRecord): r is PlacedRecord => r.location.lat !== null && r.location.lon !== null;

export function field(record: CouncilRecord, path: string): unknown {
  let value: unknown = record;
  for (const part of path.split(".")) value = (value as Record<string, unknown> | null)?.[part];
  return value;
}
export function fits(record: CouncilRecord, when?: When): boolean {
  if (!when) return true;
  const value = field(record, when.field);
  if (when.any) return value !== null && value !== undefined && value !== "";
  if (when.has !== undefined) return typeof value === "string" && value.includes(when.has);
  return value === when.is;
}

/* Search ignores accents and case, so "Iznik" finds İznik. */
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/ı/g, "i").toLowerCase();

export function createCouncil(config: CouncilConfig, rows: readonly { id: string }[], corrections: readonly Correction[]) {
  const records = applyCorrections(rows, corrections) as unknown as CouncilRecord[];
  const byId = new Map(records.map((r) => [r.id, r]));
  const weigh = (r: CouncilRecord) => (r.id === config.host ? 100 : config.foremost.includes(r.id) ? 88 : config.weights.find((w) => fits(r, w.when))?.weight ?? 25);
  const weights = new Map(records.map((r) => [r.id, weigh(r)]));
  return {
    config, records, byId,
    host: byId.get(config.host) as PlacedRecord,
    weight: (r: CouncilRecord) => weights.get(r.id)!,
    /* The first group that fits. The order in the config file matters, and the last may take all the rest. */
    groupOf: (r: CouncilRecord, c: Coloring) => c.groups.find((g) => fits(r, g.when))!,
    regions: [...new Set(records.map((r) => String(field(r, config.regions.field))))].sort(),
    labelOf: (r: CouncilRecord) => config.shortLabels[r.id] ?? r.see.name.replace(/\s*[[(].*?[\])]/g, "").trim(),
    search(query: string): CouncilRecord[] {
      const q = plain(query.trim());
      if (!q) return [];
      return records.filter((r) => r.location.pleiades_id === q || r.id.toLowerCase() === q ||
        [r.see.name, config.shortLabels[r.id], r.person.name, r.person.name_original, r.location.modern_locality, r.see.province, r.see.variants].some((s) => s && plain(s).includes(q)));
    },
  };
}
export type CouncilModel = ReturnType<typeof createCouncil>;
