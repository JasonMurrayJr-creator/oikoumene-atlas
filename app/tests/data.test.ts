import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { advance, events, nextEvent, previousEvent } from "../src/playback";
import { check, CouncilRecord, type Dataset } from "../src/schema";

const json = (path: string) => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url), "utf8"));
const councils = readdirSync(new URL("../data/attestations/councils", import.meta.url)).map((f) => json(`attestations/councils/${f}`));
const records = councils.flatMap((c) => c.records);

const palamite = readdirSync(new URL("../data/attestations/palamite", import.meta.url));

const data = (): Dataset => ({
  entities: json("entities.json"),
  sources: json("sources.json"),
  relationshipTypes: json("relationship-types.json"),
  relationships: json("relationships.json"),
  disputes: json("disputes.json"),
  claims: [
    ...json("claims.json"),
    ...json("palamas/stays.json"),
    ...json("palamas/relationship-claims.json"),
    ...json("palamas/council-claims.json"),
    ...json("palamas/work-claims.json"),
  ],
  personLinks: json("person-links.json"),
  recordIds: new Set(records.map((r) => r.id)),
  places: json("places.json"),
  people: json("people.json"),
  councils: json("palamas/councils.json"),
  works: json("palamas/works.json"),
  signatures: palamite.flatMap((f) => json(`attestations/palamite/${f}`)),
  route: json("palamas/route.json"),
});

describe("the data in the repository", () => {
  test("follows every rule", () => expect(check(data())).toEqual([]));
  test("holds 4,370 council records with unique ids", () => {
    expect(councils).toHaveLength(36);
    expect(records).toHaveLength(4370);
    expect(new Set(records.map((r) => r.id)).size).toBe(4370);
  });
  test("gives every person on the map a card, a place and a sourced link", () => {
    const d = data() as unknown as Record<string, Row[]>;
    for (const { person } of d.people!) {
      expect(d.claims!.some((c) => c.entity === person && c.place), person).toBe(true);
      expect(d.relationships!.some((r) => r.subject === person || r.object === person), person).toBe(true);
    }
    for (const r of d.relationships!) expect(d.claims!.some((c) => c.relationship === r.id && c.evidence.length), r.id).toBe(true);
  });
  test("keeps the signature counts the sources give", () => {
    const count = (f: string) => json(`attestations/palamite/${f}.json`).length;
    expect(count("constantinople-1347-february")).toBe(11 + 1);
    expect(count("constantinople-1347-after-may")).toBe(12);
    expect(count("constantinople-1347-spring")).toBe(14);
    expect(count("constantinople-1368")).toBe(18 + 8);
  });
  test("holds all 23 letters in Sinkewicz's inventory, each with a recipient", () => {
    const letters = (json("palamas/works.json") as Row[]).filter((w) => w.kind === "letter");
    const numbers = letters.map((l) => (json("palamas/work-claims.json") as Row[]).find((c) => c.entity === l.work)!.evidence[0].locator.match(/no\. (\d+)/)[1]);
    expect(numbers.map(Number).sort((a, b) => a - b)).toEqual(Array.from({ length: 23 }, (_, i) => 21 + i));
  });
  test("has the fields the pages need in every council record", () => {
    for (const r of records) expect(CouncilRecord.safeParse(r).error?.issues, r.id).toBeUndefined();
  });
});

describe("playback", () => {
  const stays: Row[] = json("palamas/route.json").map((id: string) => json("palamas/stays.json").find((s: Row) => s.id === id));
  test("holds every stay after 1330 for four seconds or more", () => {
    for (const { id, time } of stays.filter((s) => s.time.from > 1330)) expect(advance(time.from, 3.99), id).toBeLessThanOrEqual(time.to);
  });
  test("never passes a month in under a second", () => {
    for (let t = 1330; t < 1368; t += 0.05) expect(advance(t, 1) - t).toBeLessThanOrEqual(1 / 12 + 1e-9);
  });
  test("steps through the councils and the stays, forwards and back", () => {
    for (const c of json("palamas/council-claims.json") as Row[]) expect(events.some((e) => e >= c.time.from && e - c.time.from < 0.015), c.id).toBe(true);
    const seen = [];
    for (let t: number | undefined = 1330; (t = nextEvent(t)) !== undefined; ) seen.push(t);
    expect(seen).toEqual(events);
    expect(previousEvent(events[3]!)).toBe(events[2]);
    expect(nextEvent(events.at(-1)!)).toBeUndefined();
  });
  test("reaches the end, and one long step equals many short ones", () => {
    let t = 1335;
    for (let i = 0; i < 6000; i++) t = advance(t, 1 / 60);
    expect(t).toBeCloseTo(advance(1335, 100), 6);
    expect(advance(1335, 1000)).toBeGreaterThan(1368);
  });
  test("follows autumn 1350, with Rigo and Russell on Lemnos kept beside it", () => {
    const route = stays.map((s) => s.id);
    expect(route).toContain("claim:palamas-at-enters-autumn-1350");
    expect(route.filter((id) => /-(rigo|russell)$/.test(id))).toEqual([]);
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
  ["a stay with no place", (d) => { delete claim(d, "claim:palamas-at-nicaea").place; }, /needs a place and a time/],
  ["a stay at a place that does not exist", (d) => { claim(d, "claim:palamas-at-nicaea").place = "place:nowhere"; }, /unknown place/],
  ["a stay that ends before it starts", (d) => { claim(d, "claim:palamas-at-nicaea").time.to = 1300; }, /reversed/],
  ["a journey out of order", (d) => { d.route.reverse(); }, /starts before/],
  ["a place with half its coordinates", (d) => { (d.places[0] as Row).lat = null; }, /go together/],
  ["a signature at an unknown council", (d) => { (d.signatures[0] as Row).event = "event:nowhere"; }, /unknown council/],
  ["a signature with no page", (d) => { (d.signatures[0] as Row).locator = ""; }, /locator/],
  ["a council nobody placed or dated", (d) => { d.claims = d.claims.filter((c) => (c as Row).id !== "claim:constantinople-1368-took-place"); }, /where and when/],
  ["a work nobody dated", (d) => { d.claims = d.claims.filter((c) => (c as Row).id !== "claim:wrote-letter-anna"); }, /when it was written/],
  ["a letter to nobody", (d) => { (d.works as Row[]).find((w) => w.kind === "letter")!.to = null; }, /recipient/],
  ["a letter sent to an unknown place", (d) => { (d.works as Row[]).find((w) => w.place)!.place = "place:nowhere"; }, /unknown place/],
  ["an unknown field", (d) => { claim(d).certainty = "high"; }, /certainty/],
];

describe("bad entries are refused", () => {
  test.each(refused)("%s", (_name, spoil, message) => {
    const d = data();
    spoil(d);
    expect(check(d).join("\n")).toMatch(message);
  });
});
