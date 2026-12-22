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

/* Returns new records with the corrected fields. The records passed in are not changed. */
export function applyCorrections(records: readonly { id: string }[], corrections: readonly Correction[]): Row[] {
  const sets = new Map(corrections.map((c) => [c.record, c.set]));
  return records.map((r) => merge(r as unknown as Row, sets.get(r.id) ?? {}));
}
