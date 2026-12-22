import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { check, CouncilRecord, type Dataset } from "../src/schema";

const json = (path: string) => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url), "utf8"));
const councils = readdirSync(new URL("../data/attestations/councils", import.meta.url)).map((f) => json(`attestations/councils/${f}`));
const records = councils.flatMap((c) => c.records);

const data = (): Dataset => ({
  entities: json("entities.json"),
  sources: json("sources.json"),
  relationshipTypes: json("relationship-types.json"),
  relationships: json("relationships.json"),
  disputes: json("disputes.json"),
  claims: json("claims.json"),
  personLinks: json("person-links.json"),
  recordIds: new Set(records.map((r) => r.id)),
});

describe("the data in the repository", () => {
  test("follows every rule", () => expect(check(data())).toEqual([]));
  test("holds 4,370 council records with unique ids", () => {
    expect(councils).toHaveLength(36);
    expect(records).toHaveLength(4370);
    expect(new Set(records.map((r) => r.id)).size).toBe(4370);
  });
  test("has the fields the pages need in every council record", () => {
    for (const r of records) expect(CouncilRecord.safeParse(r).error?.issues, r.id).toBeUndefined();
  });
});

type Row = Record<string, any>;
const claim = (d: Dataset, id = "claim:palamas-died-1357") => d.claims.find((c) => (c as Row).id === id) as Row;
const approve = (c: Row) => Object.assign(c, { status: "approved", approvedBy: "a", approvedOn: "2026-12-22" });
const single = (d: Dataset) => claim(d, "claim:palamas-elected-thessalonica");

const refused: [string, (d: Dataset) => void, RegExp][] = [
  ["two preferred dates in one dispute", (d) => { claim(d, "claim:palamas-died-1359").preferred = true; }, /more than one preferred/],
  ["a disputed claim with no dispute", (d) => { delete claim(d, "claim:palamas-died-1358").dispute; }, /belong to a dispute/],
  ["a dispute that does not exist", (d) => { claim(d).dispute = "dispute:nope"; }, /unknown dispute/],
  ["approval with no source", (d) => { approve(single(d)).evidence = []; }, /supporting source/],
  ["approval on a catalogue entry alone", (d) => { approve(single(d)).evidence[0].access = "catalogue_only"; }, /supporting source/],
  ["a source marked read with no page", (d) => { single(d).evidence[0].locator = null; }, /page or section/],
  ["a second-hand citation that hides its route", (d) => { delete claim(d).evidence[0].via; }, /came through/],
  ["a day with no calendar", (d) => { delete claim(d).date.calendar; }, /calendar/],
  ["approval of an unverified claim", (d) => { approve(single(d)).assessment = "unverified"; }, /unverified claim/],
  ["approval with no name", (d) => { single(d).status = "approved"; }, /name and a date/],
  ["an assessment outside the charter's six", (d) => { claim(d).assessment = "majority"; }, /assessment/],
  ["an attested claim no one opened a source for", (d) => { Object.assign(approve(single(d)).evidence[0], { access: "cited_via", via: { source: "source:rigo-1993", locator: "p. 1" } }); }, /opened directly/],
  ["strong support from one source", (d) => { approve(single(d)).assessment = "strongly_supported"; }, /two sources/],
  ["an inference with no reasoning", (d) => { single(d).assessment = "inferred"; }, /written reasoning/],
  ["an office held by something other than a person", (d) => { (d.relationships[0] as Row).subject = "event:constantinople-1351"; }, /does not allow/],
  ["a death with no date", (d) => { delete claim(d).date; }, /needs a date/],
  ["a record linked to something that is not a person", (d) => { (d.personLinks[0] as Row).person = "person:nobody"; }, /not a person/],
  ["the same relationship twice", (d) => { d.relationships.push({ ...(d.relationships[0] as Row), id: "rel:again" }); }, /entered twice/],
  ["an unknown field", (d) => { claim(d).certainty = "high"; }, /certainty/],
];

describe("bad entries are refused", () => {
  test.each(refused)("%s", (_name, spoil, message) => {
    const d = data();
    spoil(d);
    expect(check(d).join("\n")).toMatch(message);
  });
});
