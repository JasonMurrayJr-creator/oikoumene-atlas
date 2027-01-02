import rules from "../data/attestations/wording-rules.json";

type Row = Record<string, unknown>;
export interface Correction { record: string; why: string; source: string; locator: string; set: Row }

const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);

function merge(record: Row, set: Row): Row {
  const next = { ...record };
  for (const [key, value] of Object.entries(set)) {
    const old = next[key];
    next[key] = isRow(value) && isRow(old) ? merge(old, value) : value;
  }
  return next;
}

/* One name for each modern country, and phrases that were wrong in a whole list. The first lists named some places in several ways.
   scripts/make_downloads.py follows the same rules. */
function inOneWording(record: Row): Row {
  const { location, sources } = record as { location?: Row; sources?: Row };
  const next = { ...record };
  const reword = (text: string, phrases: Record<string, string>) => Object.entries(phrases).reduce((t, [was, now]) => t.replace(was, now), text);
  const { notes, dispute } = record as { notes?: unknown; dispute?: Row };
  if (typeof notes === "string") next.notes = reword(notes, rules.notes);
  if (typeof dispute?.note === "string") next.dispute = { ...dispute, note: reword(dispute.note, rules.notes) };
  const country = (rules.countries as Record<string, string>)[location?.modern_country as string];
  if (country) next.location = { ...location, modern_country: country };
  if (typeof sources?.text === "string") next.sources = { ...sources, text: reword(sources.text, rules.phrases) };
  return next;
}

/* Returns new records with the corrected fields. The records passed in are not changed. */
export function applyCorrections(records: readonly { id: string }[], corrections: readonly Correction[]): Row[] {
  const sets = new Map(corrections.map((c) => [c.record, c.set]));
  return records.map((r) => inOneWording(merge(r as unknown as Row, sets.get(r.id) ?? {})));
}

/* A name in the lists whose see nobody can place. */
export interface Unplaced { name: string; see_as_written: string; list_no: string; note: string }
/* A list that has been compared with its printed edition, and what that changed in the names that cannot be placed.
   These have no id, so `entry` counts them from 0 and `was` holds the see as the first list had it. */
export interface EditionCheck { edition: string; compared: string; unplaced: { entry: number; was: string; set: Partial<Unplaced> }[] }

export const afterCheck = (text: string) => text.replace(/not yet checked against the edition/, "compared with the edition in December 2026");
export function checkUnplaced(entries: Unplaced[], check?: EditionCheck): Unplaced[] {
  const sets = new Map(check?.unplaced.map((u) => [u.entry, u.set]));
  return entries.map((e, i) => ({ ...e, ...sets.get(i) }));
}
