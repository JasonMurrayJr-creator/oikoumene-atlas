import config from "../data/councils/constantinople-1351.json";
import file from "../data/attestations/councils/constantinople_1341_1351.json";
import corrections from "../data/attestations/corrections.json";
import { applyCorrections } from "./corrections";
import basemap from "../data/geography/basemap-constantinople-1351.json";
import personLinks from "../data/person-links.json";

export interface CouncilRecord {
  id: string;
  list: { number?: string | null };
  person: { name: string; name_original: string | null };
  rank: string;
  council_role: string;
  dispute: { note: string | null };
  see: { name: string; variants: string | null; province: string; region: string };
  primary_language: string;
  location: {
    modern_locality: string | null; modern_country: string | null; lat: number | null; lon: number | null;
    pleiades_id: string | null; barrington_ref: string | null; tier: "A" | "B" | "C"; tier_label: string;
  };
  sources: { text: string };
  notes: string | null;
  stance: { party: string | null; certainty: string | null; basis: string | null };
}

export type PlacedRecord = CouncilRecord & { location: { lat: number; lon: number } };

export interface Group { id: string; label: string; color: string; test: string; value: string }
export interface Coloring { id: string; label: string; field: string; note?: string; groups: Group[] }
export type Bounds = [number, number, number, number];

export { basemap, config };
/* The converted file stays as it was made. What has been found wrong in it since is put right here. */
export const records = applyCorrections(file.records, corrections) as unknown as CouncilRecord[];
export const isPlaced = (r: CouncilRecord): r is PlacedRecord => r.location.lat !== null && r.location.lon !== null;
export const colorings = config.colorings as Coloring[];
export const byId = new Map(records.map((r) => [r.id, r]));

const UNASSIGNED: Group = { id: "", label: "Not assigned", color: "#9ca3af", test: "", value: "" };

function field(record: CouncilRecord, path: string): string {
  let value: unknown = record;
  for (const part of path.split(".")) value = (value as Record<string, unknown> | null)?.[part];
  return typeof value === "string" ? value : "";
}

/* The first group whose test fits. The order in the config file matters. */
export function groupOf(record: CouncilRecord, coloring: Coloring): Group {
  const value = field(record, coloring.field);
  return (
    coloring.groups.find((g) =>
      g.test === "equals" ? value === g.value
      : g.test === "startsWith" ? value.startsWith(g.value)
      : g.test === "includes" ? value.includes(g.value)
      : g.test === "empty" && value === "",
    ) ?? UNASSIGNED
  );
}

const roles = colorings.find((c) => c.id === "role")!;
export const roleOf = (r: CouncilRecord) => groupOf(r, roles).id;
export const isRinged = (r: CouncilRecord) => config.ring.roles.includes(roleOf(r));
export const isCrossed = (r: CouncilRecord) => config.crossedRoles.includes(roleOf(r));
export const partyColoring = colorings.find((c) => c.id === "party")!;

export function shortLabel(r: CouncilRecord): string {
  const set = (config.shortLabels as Record<string, string>)[r.id];
  return set ?? r.see.name.replace(/\s*[[(].*?[\])]/g, "").trim();
}

export function priority(r: CouncilRecord): number {
  if (r.id === config.hostRecord) return 100;
  if (r.rank === "Patriarch") return 90;
  if (r.stance.party === "palamas") return 85;
  return isCrossed(r) ? 80 : 25;
}

export const personOf = (r: CouncilRecord) => personLinks.find((l) => l.attestation === r.id)?.person;

/* Search ignores accents and case, so "Durres" finds Durrës. */
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function search(query: string): CouncilRecord[] {
  const q = plain(query.trim());
  if (!q) return [];
  return records.filter(
    (r) =>
      r.location.pleiades_id === q ||
      [r.see.name, r.person.name, r.person.name_original, r.location.modern_locality, r.see.province, r.see.variants]
        .some((s) => s && plain(s).includes(q)),
  );
}
