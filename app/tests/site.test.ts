import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "vitest";
// @ts-expect-error a plain script, without types
import { methodData } from "../scripts/make_method_data.mjs";
import { createCouncil, field, type CouncilConfig } from "../src/council-model";

const json = (path: string) => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url), "utf8"));
const site = json("site/councils.json");
const points = json("site/points.json");
const converted = readdirSync(new URL("../data/attestations/councils", import.meta.url)).flatMap((f) => json(`attestations/councils/${f}`).records);

test("the home page counts every record of every council", () => {
  expect(site.councils).toHaveLength(58);
  expect(site.tiers.A + site.tiers.B + site.tiers.C).toBe(converted.length);
  const shown = site.collections.flatMap((c: { groups: { councils: string[] }[] }) => c.groups.flatMap((g) => g.councils)).sort();
  expect(shown).toEqual(site.councils.map((c: { id: string }) => c.id).sort());
  for (const c of site.councils) expect(points[c.id].length, c.id).toBeGreaterThan(0);
});

test("a download holds what the map shows, record by record", () => {
  const corrections = json("attestations/corrections.json");
  const checks = json("attestations/edition-checks.json");
  const councils = Object.fromEntries(readdirSync(new URL("../data/attestations/councils", import.meta.url)).map((f) => { const d = json(`attestations/councils/${f}`); return [d.source_file, d]; }));
  let corrected = 0;
  for (const c of site.councils) {
    const file = json(`../../data/${c.data}`);
    const { records, header } = councils[c.data];
    const council = createCouncil(json(`councils/${c.id}.json`), records, corrections, header.metadata?.unmapped_entries, checks[c.data.replace("_sees.geojson", ".json")]);
    const shown = council.records;
    if (header.metadata?.unmapped_entries) expect(file.metadata.unmapped_entries, c.id).toEqual(council.unplaced);
    expect(file.features.map((f: { id: string }) => f.id), c.id).toEqual(shown.map((r) => r.id));
    file.features.forEach((f: { geometry: { coordinates: number[] } | null; properties: Record<string, unknown> }, i: number) => {
      const r = shown[i]!;
      const { lat, lon } = r.location;
      expect(f.geometry && f.geometry.coordinates, r.id).toEqual(lat === null ? null : [lon, lat]);
      const values = Object.values(f.properties);
      if ("modern_country" in f.properties) expect(f.properties.modern_country || null, r.id).toBe(r.location.modern_country || null);
      for (const v of [r.see.name, r.location.tier_label, r.sources.text, r.notes, r.location.pleiades_id]) if (v) expect(values, r.id).toContain(v);
      if (f.properties.correction) corrected++;
    });
    expect(c.placed, c.id).toBe(shown.filter((r) => r.location.lat !== null).length);
  }
  expect(corrected).toBe(corrections.length);
});

test("the page on method lists what the data holds now", () => {
  expect(json("site/method.json")).toEqual(methodData());
});

for (const id of ["nicaea-325", ...json("site/added-councils.json").map((c: { id: string }) => c.id)]) {
  const config = json(`councils/${id}.json`) as CouncilConfig;
  const council = createCouncil(config, json(`attestations/councils/${id.replaceAll("-", "_")}.json`).records, json("attestations/corrections.json"));
  test(`${id}: the file that shapes the page fits its records`, () => {
    expect(council.host?.id).toBe(config.host);
    expect(Boolean(config.host) !== Boolean(config.seat)).toBe(true);
    for (const key of [...config.foremost, ...Object.keys(config.shortLabels), ...Object.keys(config.people)]) expect(council.byId.has(key), key).toBe(true);
    const paths = [config.standing, config.regions.field, ...config.facts.map((f) => f[1]), ...config.numbers.map((n) => n[1])];
    for (const path of paths) expect(council.records.every((r) => field(r, path) !== undefined), path).toBe(true);
    for (const c of config.colorings) for (const r of council.records) expect(council.groupOf(r, c), `${c.id} ${r.id}`).toBeDefined();
    for (const f of config.filters) expect(council.records.some((r) => council.groupOf(r, { id: "", label: "", groups: [{ ...f, dark: "", light: "" }] })), f.id).toBe(true);
  });
}
