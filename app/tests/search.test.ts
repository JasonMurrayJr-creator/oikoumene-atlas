import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { filesOf, searchData } from "../scripts/make_search_data.mjs";
import { loadTexts, searchSite } from "../src/search-model";

const made = searchData();
await loadTexts();
const first = (query: string, group: string) => searchSite(query).find((g) => g.id === group)?.hits(1)[0];

test("the search reads what the data holds now", () => {
  for (const [path, text] of Object.entries(filesOf(made))) expect(readFileSync(new URL(`../data/${path}`, import.meta.url), "utf8") === text, `${path} is out of date: run node scripts/make_search_data.mjs`).toBe(true);
});

test("every record of every council can be found once", () => {
  const councils = JSON.parse(readFileSync(new URL("../data/site/councils.json", import.meta.url), "utf8")).councils as { count: number }[];
  const ids = made.search.men.flatMap((m) => m.r.map((r) => r[0]));
  expect(ids).toHaveLength(councils.reduce((n, c) => n + c.count, 0));
  expect(new Set(ids).size).toBe(ids.length);
});

describe("finding things", () => {
  test.each([
    ["theodoret cyrrhus", "people", /Theodoret/], ["Kyrillos Alexandria", "people", /Cyril/], ["hosius", "people", /Hosius/], ["Palamas", "people", /Gregory Palamas/],
    ["iznik", "cities", /Nicaea/], ["Ephesus", "cities", /^Ephesus$/], ["ephesus 431", "councils", /431/], ["hesychasm", "ideas", /Hesychasm/], ["triads", "ideas", /Triads/],
    ["Nestorius", "acts", /./], ["method", "pages", /Method/],
  ])("%s", (query, group, name) => expect(first(query, group)?.name).toMatch(name));
  test("nothing is made up for a word the atlas does not have", () => expect(searchSite("zzyzx")).toEqual([]));
  test("a bishop shows every council he is listed at", () => expect(first("juvenal jerusalem", "people")?.lists.map((l) => l.text)).toEqual(["Ephesus 431", "Ephesus 449", "Chalcedon 451"]));
  test("an uncertain match stays apart and gives its reason", () => {
    const hit = first("serapion antipyrgus", "people")!;
    expect(hit.lists).toHaveLength(1);
    expect(hit.perhaps?.[0]?.why).toMatch(/34 years/);
  });
});
