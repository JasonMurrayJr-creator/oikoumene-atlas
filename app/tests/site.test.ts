import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, test } from "vitest";
// @ts-expect-error a plain script, without types
import { methodData } from "../scripts/make_method_data.mjs";
import { cityData, cityList, cities } from "../scripts/make_city_data.mjs";
import { createCouncil, field, type CouncilConfig } from "../src/council-model";
import { mercator } from "../src/ground";
import { sources } from "../src/sources";
import { cellsOf, churchById, churches, LAST, moments, proofs, ranks, RULED, ruleOf, rules, search, shareOf, shares, ties, towns } from "../src/spread-model";

const json = (path: string) => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url), "utf8"));
const site = json("site/councils.json");
const points = json("site/points.json");
const converted = readdirSync(new URL("../data/attestations/councils", import.meta.url)).flatMap((f) => json(`attestations/councils/${f}`).records);

test("the home page counts every record of every council", () => {
  expect(site.councils).toHaveLength(63);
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

describe("the map of the patriarchates", () => {
  const all = [...Object.values(rules).flat(), ...[...shares.values()].flat(), ...churches, ...moments, ...ties, ...ranks].flatMap((x) => x.evidence);
  test("every statement has a source the site knows", () => {
    for (const c of proofs(all)) for (const e of c.evidence) expect(sources.has(e.source), e.source).toBe(true);
    for (const t of towns) if (t.early) expect(sources.has(t.early.source), t.name).toBe(true);
  });
  test("every town has a rule for every year from 325", () => {
    for (const t of towns) for (const y of [Math.max(RULED, t.first), LAST]) expect(ruleOf(t, y), `${t.name} ${y}`).not.toBeNull();
    for (const r of Object.values(rules)) expect(r.map((x) => x.from)).toEqual(r.map((x) => x.from).sort((a, b) => a - b));
  });
  test("the boundaries move when the councils move them", () => {
    const who = (name: string, year: number) => { const r = ruleOf(towns.find((t) => t.name === name && t.lists.length > 1)!, year); return r && [r.who, r.also].filter(Boolean).join("+"); };
    expect(who("Ephesus", 300)).toBeNull();
    expect(who("Ephesus", 431)).toBe("");
    expect(who("Ephesus", 451)).toBe("constantinople");
    expect(who("Jerusalem", 450)).toBe("antioch");
    expect(who("Jerusalem", 451)).toBe("jerusalem");
    expect(who("Thessalonica", 700)).toBe("rome");
    expect(who("Thessalonica", 733)).toBe("rome+constantinople");
    expect(who("Carthage", 500)).toBe("africa");
    expect(churchById.get("africa")!.under).toBe("rome");
  });
  test("the shading says how many were Christian", () => {
    const level = (name: string, year: number) => shareOf(towns.find((t) => t.name === name)!, year).level;
    for (const t of towns) for (const y of [t.first, LAST]) expect(shareOf(t, y), `${t.name} ${y}`).toBeDefined();
    expect([200, 325, 423].map((y) => level("Ephesus", y))).toEqual([1, 3, 3]);
    expect([200, 325, 423].map((y) => level("Alexandria", y))).toEqual([1, 2, 3]);
    expect([444, 461, 560].map((y) => level("Armagh", y))).toEqual([1, 2, 3]);
    expect(level("Seleucia-Ctesiphon", LAST)).toBe(2);
  });
  test("the shading stays close to its town and does not overlap", () => {
    const few = towns.filter((t) => t.tier !== "C" && t.first <= 325);
    const cells = cellsOf(few);
    const inside = (p: number[], c: number[][]) => c.every((a, i) => { const b = c[(i + 1) % c.length]!; return (b[0]! - a[0]!) * (p[1]! - a[1]!) - (b[1]! - a[1]!) * (p[0]! - a[0]!) >= -1e-12; });
    few.forEach((t, i) => {
      const p = mercator(t.lon, t.lat);
      expect(inside(p, cells[i]!), t.name).toBe(true);
      expect(cells.filter((c) => inside(p, c)).length, t.name).toBe(few.filter((o) => o.lat === t.lat && o.lon === t.lon).length);
    });
  });
  test("search finds a town by its modern name", () => expect(search("antakya")[0]?.name).toBe("Antioch"));
});

test.each(cities)("%s: the city page holds every council record of its bishops, as they are now", (id) => {
  const made = cityData(id);
  expect(json(`site/cities/${id}.json`)).toEqual(made);
  const years = made.entries.map((e: { council: string }) => site.councils.find((c: { id: string }) => c.id === e.council)!.year);
  expect(years).toEqual([...years].sort((a: number, b: number) => a - b));
  const ids = made.entries.map((e) => e.record);
  for (const e of made.entries) {
    expect(made.places[e.at], e.record).toBeDefined();
    for (const other of [e.same, e.maybe]) if (other) expect(ids.indexOf(other), e.record).toBeLessThan(ids.indexOf(e.record));
  }
  /* A note on a gap belongs between two councils that follow each other in the list. */
  for (const g of made.gaps) expect(years[years.lastIndexOf(g.after) + 1], `${g.after}`).toBe(g.before);
});

test("the list of cities is as the cities are now", () => expect(json("site/cities.json")).toEqual(cityList()));

test("the links of the city pages lead to pages that exist", () => {
  const pages = new Set(readdirSync(new URL("..", import.meta.url)).filter((f) => f.endsWith(".html")));
  for (const id of cities) for (const href of JSON.stringify(json(`site/cities/${id}.json`)).match(/\.\/[\w-]+\.html/g) ?? []) expect(pages, `${id} ${href}`).toContain(href.slice(2));
});
