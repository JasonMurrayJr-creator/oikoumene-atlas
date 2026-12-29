import { afterCheck, applyCorrections, checkUnplaced, type Correction, type EditionCheck, type Unplaced } from "./corrections";

/* A council page is made from three things: the converted records, what has been corrected in them since,
   and a file in data/councils that says how to show them. Nothing here belongs to one council. */

/* A rule about a record. A field is a given value, starts with or holds some words, is one of several values, or is filled in at all. */
export type When =
  | { field: string; is?: string | boolean; has?: string; starts?: string; in?: string[]; any?: boolean }
  | { all: When[] } | { some: When[] } | { not: When };
interface Shade { label: string; dark: string; light: string }
export interface Group extends Shade { when?: When }
export interface Coloring { id: string; label: string; groups: Group[] }
export interface Ring extends Shade { dashed?: boolean; when: When }
export type Bounds = [west: number, south: number, east: number, north: number];

export interface CouncilConfig {
  id: string; event: string; title: string; when: string; where: string;
  /* Where the council met: the record of the bishop of that place, or the place itself when no bishop of it is on the map. */
  host?: string; seat?: { name: string; lon: number; lat: number };
  /* Whether its bishops came from beyond the wide painting, so that the page needs the map of the whole world. */
  world?: boolean;
  represented: string; list: string; basis: string;
  /* Where the map does not follow the edition it is based on, and why. */
  differs?: { title: string; items: { name: string; text: string }[] };
  numbers: [string, string][]; facts: [string, string][];
  regions: { label: string; field: string };
  /* The field that says how a person stood at the council. */
  standing: string;
  /* A second note on where the person stood, for councils whose records hold one. */
  party?: { label: string; names: Record<string, string>; method: string };
  /* What the page opens with, when no statement with sources says it, and who presided. */
  lead?: string; presided?: string;
  /* Where the statements on what the council did are kept: the folder in data, and the councils in it. */
  story?: { study: string; events: string[] };
  /* Whether the sketch of Roman roads and the frontier fits the time. */
  sketch?: boolean;
  badges: { when: When; text: string }[];
  filters: { id: string; label: string; when: When }[];
  colorings: Coloring[];
  rings: Ring[];
  crossed?: When;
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
  stance?: { party?: string | null; certainty?: string | null; basis?: string | null };
  primary_language: string;
  location: {
    modern_locality: string | null; modern_country: string | null; lat: number | null; lon: number | null;
    pleiades_id: string | null; barrington_ref: string | null; tier: "A" | "B" | "C"; tier_label: string;
    alternatives?: { name: string; lat: number; lon: number; note: string }[];
  };
  sources: { text: string; references?: string[] };
  notes: string | null;
}
export type PlacedRecord = CouncilRecord & { location: { lat: number; lon: number } };
export const isPlaced = (r: CouncilRecord): r is PlacedRecord => r.location.lat !== null && r.location.lon !== null;

/* The records of 424 were made first and keep some things under other names. This gives them the shape of the rest. */
type Early = CouncilRecord & { record_category: string; person: { name_syriac: string | null }; see: { variants: string[] | string | null }; dispute: { type: string | null } };
export function inOneShape(row: CouncilRecord): CouncilRecord {
  if (!("record_category" in row)) return row;
  const r = row as Early;
  return {
    ...r, person: { name: r.person.name ?? "No bishop named", name_original: r.person.name_syriac },
    see: { ...r.see, variants: ([] as (string | null)[]).concat(r.see.variants).join(", ") },
    dispute: { ...r.dispute, note: r.dispute.type },
  };
}

export function field(record: CouncilRecord, path: string): unknown {
  let value: unknown = record;
  for (const part of path.split(".")) value = (value as Record<string, unknown> | null)?.[part];
  return value;
}
export function fits(record: CouncilRecord, when?: When): boolean {
  if (!when) return true;
  if ("all" in when) return when.all.every((w) => fits(record, w));
  if ("some" in when) return when.some.some((w) => fits(record, w));
  if ("not" in when) return !fits(record, when.not);
  const value = field(record, when.field);
  if (when.any) return value !== null && value !== undefined && value !== "";
  if (when.has !== undefined) return typeof value === "string" && value.includes(when.has);
  if (when.starts !== undefined) return typeof value === "string" && value.startsWith(when.starts);
  if (when.in) return when.in.includes(value as string);
  return value === when.is;
}

/* Search ignores accents and case, so "Iznik" finds İznik. */
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/ı/g, "i").toLowerCase();

export function createCouncil(config: CouncilConfig, rows: readonly { id: string }[], corrections: readonly Correction[], entries: Unplaced[] = [], edition?: EditionCheck) {
  const records = (applyCorrections(rows, corrections) as unknown as CouncilRecord[]).map(inOneShape).map((r) => (edition ? { ...r, sources: { ...r.sources, text: afterCheck(r.sources.text) } } : r));
  const unplaced = checkUnplaced(entries, edition);
  const byId = new Map(records.map((r) => [r.id, r]));
  const weigh = (r: CouncilRecord) => (r.id === config.host ? 100 : config.foremost.includes(r.id) ? 88 : config.weights.find((w) => fits(r, w.when))?.weight ?? 25);
  const weights = new Map(records.map((r) => [r.id, weigh(r)]));
  const host = config.host ? (byId.get(config.host) as PlacedRecord) : undefined;
  return {
    config, records, byId, unplaced, host,
    /* The point where the lines meet. */
    centre: config.seat ?? { name: host!.see.name, lon: host!.location.lon, lat: host!.location.lat },
    weight: (r: CouncilRecord) => weights.get(r.id)!,
    /* The first group that fits. The order in the config file matters, and the last may take all the rest. */
    groupOf: (r: CouncilRecord, c: Coloring) => c.groups.find((g) => fits(r, g.when))!,
    regions: [...new Set(records.flatMap((r) => (field(r, config.regions.field) as string | null) ?? []))].sort(),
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
