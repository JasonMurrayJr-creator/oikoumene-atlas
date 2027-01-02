import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { createActs, type ActsFile, type Guide } from "../src/acts-model";
import { read, start, write } from "../src/address";
import { search, type Selection, type Study } from "../src/atlas-data";
import { applyCorrections } from "../src/corrections";
import { presence, strength } from "../src/meetings";
import { linksFrom, saintLinks } from "../src/saint-links";
import { athanasius, maximus, palamas, studies } from "../src/studies";
import { check, CorrectedRecord, Correction, CouncilRecord, type Dataset } from "../src/schema";

const { standing, stepsOf, turned, years: { beginnings }, play: { advance, events, nextEvent, previousEvent } } = palamas;

const json = (path: string) => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url), "utf8"));
const councils = readdirSync(new URL("../data/attestations/councils", import.meta.url)).map((f) => json(`attestations/councils/${f}`));
const records = councils.flatMap((c) => c.records);

const palamite = readdirSync(new URL("../data/attestations/palamite", import.meta.url));

/* The councils that belong to none of the three saints, in one folder for each part of the Church. */
const otherCouncils = ["ecumenical", "western", "persian", "byzantine"];
const fromOthers = (file: string) => otherCouncils.flatMap((f) => json(`${f}/${file}.json`));

const data = (): Dataset => ({
  entities: [...json("entities.json"), ...json("athanasius/entities.json"), ...json("maximus/entities.json"), ...fromOthers("entities")],
  sources: [...json("sources.json"), ...json("athanasius/sources.json"), ...json("maximus/sources.json"), ...json("ecumenical/sources.json"), ...json("council-sources.json")],
  relationshipTypes: [...json("relationship-types.json"), ...json("athanasius/relationship-types.json")],
  relationships: [...json("relationships.json"), ...json("athanasius/relationships.json"), ...json("maximus/relationships.json")],
  disputes: [...json("disputes.json"), ...json("athanasius/disputes.json"), ...json("maximus/disputes.json")],
  claims: [
    ...json("claims.json"),
    ...json("palamas/stays.json"),
    ...json("palamas/relationship-claims.json"),
    ...json("palamas/council-claims.json"),
    ...json("palamas/work-claims.json"),
    ...json("palamas/topic-claims.json"),
    ...json("palamas/tie-claims.json"),
    ...json("palamas/life-claims.json"),
    ...json("palamas/council-act-claims.json"),
    ...["stays", "relationship-claims", "council-claims", "council-act-claims", "work-claims", "life-claims", "person-claims", "topic-claims", "tie-claims"].flatMap((f) => json(`athanasius/${f}.json`)),
    ...["stays", "relationship-claims", "council-claims", "council-act-claims", "work-claims", "life-claims", "person-claims"].flatMap((f) => json(`maximus/${f}.json`)),
    ...json("saint-link-claims.json"),
    ...fromOthers("council-claims"),
    ...fromOthers("council-act-claims"),
  ],
  personLinks: json("person-links.json"),
  recordIds: new Set(records.map((r) => r.id)),
  places: [...json("places.json"), ...json("athanasius/places.json"), ...json("maximus/places.json"), ...json("council-places.json")],
  people: [...json("people.json"), ...json("athanasius/people.json"), ...json("maximus/people.json")],
  acts: [...json("palamas/council-acts.json"), ...fromOthers("council-acts"), ...json("athanasius/council-acts.json"), ...json("maximus/council-acts.json")],
  works: [...json("palamas/works.json"), ...json("athanasius/works.json"), ...json("maximus/works.json")],
  topics: [...json("palamas/institutions.json"), ...json("palamas/ideas.json"), ...json("athanasius/ideas.json")],
  signatures: palamite.flatMap((f) => json(`attestations/palamite/${f}`)),
  saintLinks: json("saint-links.json"),
  studies: [
    { self: "person:gregory-palamas", name: "Palamas", councils: json("palamas/councils.json"), life: json("palamas/life.json"), exiles: [], route: json("palamas/route.json") },
    { self: "person:athanasius", name: "Athanasius", councils: json("athanasius/councils.json"), life: json("athanasius/life.json"), exiles: json("athanasius/exiles.json"), route: json("athanasius/route.json") },
    { self: "person:maximus", name: "Maximus", councils: json("maximus/councils.json"), life: json("maximus/life.json"), exiles: json("maximus/exiles.json"), route: json("maximus/route.json") },
  ],
});

describe("the data in the repository", () => {
  test("follows every rule", () => expect(check(data())).toEqual([]));
  test("says what every council decided", () => {
    const written = new Set(data().acts.map((a) => (a as { event: string }).event));
    const configs = readdirSync(new URL("../data/councils", import.meta.url)).map((f) => json(`councils/${f}`));
    expect(configs).toHaveLength(58);
    for (const c of configs) for (const e of c.story?.events ?? [null]) expect(written, c.id).toContain(e);
  });
  test("holds 5,809 council records with unique ids", () => {
    expect(councils).toHaveLength(58);
    expect(records).toHaveLength(5809);
    expect(new Set(records.map((r) => r.id)).size).toBe(5809);
  });
  test("gives every person on the map a card, a place and a sourced link", () => {
    const d = data() as unknown as Record<string, Row[]>;
    for (const { person } of d.people!) {
      expect(d.claims!.some((c) => c.entity === person && c.place), person).toBe(true);
      expect(d.relationships!.some((r) => r.subject === person || r.object === person), person).toBe(true);
    }
    for (const r of d.relationships!) expect(d.claims!.some((c) => c.relationship === r.id && c.evidence.length), r.id).toBe(true);
  });
  test("lets people change sides, each step with a page, and nobody for and against Palamas at once", () => {
    const at = (who: string, t: number | null) => { const s = standing(`person:${who}`, t); return [s.kind, s.phase]; };
    expect([1338, 1341.3, 1343, null].map((t) => at("akindynos", t))).toEqual([["ally", "now"], ["ally", "after"], ["opponent", "now"], ["opponent", "all"]]);
    expect([1338, 1341.45, 1344].map((t) => at("kalekas", t))).toEqual([[null, "before"], ["ally", "now"], ["opponent", "now"]]);
    expect([1346.8, 1348, 1350.8, 1351.5].map((t) => at("matthew-ephesus", t))).toEqual([[null, "before"], ["opponent", "now"], ["opponent", "after"], ["opponent", "now"]]);
    expect([1335, 1344, 1346.5, 1349].map((t) => standing("person:anna", t).text)).toEqual(["No side taken yet", "Regent while he is in prison", "Moves away from Kalekas and hears his case", "Turns to him"]);
    expect(turned.map((id) => id.replace("person:", ""))).toEqual(["akindynos", "kalekas", "anna", "matthew-ephesus", "john-v"]);
    for (const id of turned) for (const l of stepsOf(id)) for (const e of l.claim.evidence) expect(e.locator && e.access === "read", l.id).toBeTruthy();
    const d = data();
    const clash = d.claims.map((c) => ((c as Row).id === "claim:akindynos-opposed-palamas" ? { ...(c as Row), time: { from: 1340, to: 1347, label: "x" } } : c));
    expect(check({ ...d, claims: clash })).toEqual(["claim:akindynos-opposed-palamas: stands against Palamas while claim:akindynos-disciple-of-palamas stands with him"]);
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
  test("keeps the city, its see and the patriarchate apart, and says nothing about an institution or an idea without a page", () => {
    const topics = [...json("palamas/institutions.json"), ...json("palamas/ideas.json")] as Row[];
    expect(topics.filter((t) => t.kind !== "idea").length).toBe(14);
    expect(topics.filter((t) => t.kind === "idea").length).toBe(4);
    const kinds = Object.fromEntries((json("entities.json") as Row[]).map((e) => [e.id, e.subtype]));
    expect([kinds["unit:see-of-thessalonica"], kinds["unit:patriarchate-of-constantinople"]]).toEqual(["metropolis", "patriarchate"]);
    for (const c of json("palamas/topic-claims.json") as Row[]) for (const e of c.evidence) expect(e.locator && ["read", "cited_via"].includes(e.access), c.id).toBeTruthy();
  });
  test("gives a page for everything it says about the ideas of St. Athanasius, and uses every statement once", () => {
    const ideas = json("athanasius/ideas.json") as Row[];
    const claims = json("athanasius/topic-claims.json") as Row[];
    expect(ideas.length).toBe(6);
    expect(ideas.flatMap((i) => i.sections.flatMap((s: Row) => s.claims))).toEqual(claims.map((c) => c.id));
    for (const c of claims) for (const e of c.evidence) expect(e.locator && ["read", "cited_via"].includes(e.access), c.id).toBeTruthy();
  });
  test("follows Pino and Torrance on every idea, ahead of Russell", () => {
    const claims = new Map((json("palamas/topic-claims.json") as Row[]).map((c) => [c.id, c.evidence[0].source.replace(/-\d+$/, "")]));
    for (const idea of json("palamas/ideas.json") as Row[]) {
      expect(idea.guides.map((g: Row) => g.name).sort(), idea.topic).toEqual(["Dr Tikhon Pino", "Fr Alexis Torrance"]);
      const used: string[] = idea.sections.flatMap((s: Row) => s.claims).map((c: string) => claims.get(c));
      const count = (...from: string[]) => used.filter((s) => from.includes(s)).length;
      expect(count("source:pino", "source:torrance"), idea.topic).toBeGreaterThan(count("source:russell"));
    }
    const today = (json("palamas/ideas.json") as Row[]).find((i) => i.topic === "concept:essence-and-energies")!.sections.at(-1);
    expect([today.title, claims.get(today.claims[0])]).toEqual(["Where scholars differ today", "source:pino"]);
  });
  test("has a face and a whole picture for everyone with a portrait, and no picture without a note on what it rests on", () => {
    const files = readdirSync(new URL("../src/portraits", import.meta.url)).sort();
    const named = [...json("people.json"), ...json("athanasius/people.json"), ...json("maximus/people.json")].filter((p) => p.portrait).map((p: Row) => p.person.replace("person:", ""));
    expect(files).toEqual(named.flatMap((n) => [`${n}-face.webp`, `${n}.webp`]).sort());
    expect(named.length).toBe(69);
  });
  test("says what each council did, uses every statement once, and gives a page for each", () => {
    const acts = json("palamas/council-acts.json") as Row[];
    const claims = json("palamas/council-act-claims.json") as Row[];
    const used = acts.flatMap((a) => [...a.synopsis, ...[...a.decisions, ...a.definitions, ...a.canons.issued, ...a.canons.cited].map((x: Row) => x.claim)]);
    expect(used).toEqual(claims.map((c) => c.id));
    for (const c of claims) for (const e of c.evidence) expect(e.locator && e.access === "read", c.id).toBeTruthy();
  });
  test("tells the life of Palamas in order, uses every statement once, and gives a page for each", () => {
    const life = json("palamas/life.json") as Row[];
    const claims = json("palamas/life-claims.json") as Row[];
    expect(life.flatMap((c) => c.claims)).toEqual(claims.map((c) => c.id));
    const dated = life.filter((c) => c.time);
    expect(dated.map((c) => c.at)).toEqual(dated.map((c) => c.at).sort((a, b) => a - b));
    for (const c of claims) for (const e of c.evidence) expect(e.locator || e.via?.locator, c.id).toBeTruthy();
  });
  test("has the fields the pages need in every council record", () => {
    for (const r of records) expect(CouncilRecord.safeParse(r).error?.issues, r.id).toBeUndefined();
  });
  test("corrects council records only with a reason, a source and a page", () => {
    const rows = Correction.array().parse(json("attestations/corrections.json"));
    const known = [...json("sources.json"), ...json("ecumenical/sources.json")].map((s: Row) => s.id);
    expect(new Set(rows.map((c) => c.record)).size).toBe(rows.length);
    for (const c of rows) {
      const before = records.find((r) => r.id === c.record);
      expect(before, c.record).toBeDefined();
      expect(known, c.record).toContain(c.source);
      const [after] = applyCorrections([before], [c]);
      expect(after, c.record).not.toEqual(applyCorrections([before], [])[0]);
      expect(CorrectedRecord.safeParse(after).error?.issues, c.record).toBeUndefined();
    }
    const [half] = applyCorrections([records[0]], [{ ...rows[0]!, record: records[0].id, set: { location: { lat: null } } }]);
    expect(CorrectedRecord.safeParse(half).success).toBe(false);
  });
});

describe("links between two saints", () => {
  test("lead from either saint to the other, and use every statement once with its page", () => {
    const claims = json("saint-link-claims.json") as Row[];
    expect(saintLinks.flatMap((l) => l.claims.map((c) => c.id))).toEqual(claims.map((c) => c.id));
    for (const c of claims) for (const e of c.evidence) expect(e.locator && ["read", "cited_via"].includes(e.access), c.id).toBeTruthy();
    const between = (a: Study, b: Study) => saintLinks.filter((l) => l.between.includes(a) && l.between.includes(b));
    for (const study of studies) expect(linksFrom(study)).toEqual(studies.filter((o) => o !== study).map((other) => ({ other, links: between(study, other) })));
    expect([between(athanasius, palamas), between(maximus, palamas), between(athanasius, maximus)].map((l) => l.length)).toEqual([10, 2, 1]);
  });
  test("stand on the page of every idea they touch, and on no other", () => {
    for (const study of studies) for (const idea of study.ideas) {
      const shown = linksFrom(study, idea.id).flatMap((g) => g.links);
      expect(shown, idea.id).toEqual(saintLinks.filter((l) => l.topics.some((x) => x.topic === idea)));
    }
  });
  test("are refused when a saint has no study or an idea has no page", () => {
    const d = data();
    const [link] = d.saintLinks as Row[];
    expect(check({ ...d, saintLinks: [{ ...link, saints: ["person:athanasius", "person:antony"], topics: ["concept:nothing"] }] })).toEqual([`${link!.id}: person:antony has no study`, `${link!.id}: no statement called ${link!.claims[0]}`, `${link!.id}: no statement called ${link!.claims[1]}`, `${link!.id}: concept:nothing has no panel to go to`]);
  });
});

describe("links", () => {
  test.each(studies.map((s) => [s.id, s] as const))("every record of %s has its own link, and each leads back to it", (_id, study: Study) => {
    const all: Selection[] = [
      ...study.people.map((p) => ({ type: "person" as const, id: p.id })),
      ...study.councils.map((c) => ({ type: "council" as const, id: c.id })),
      ...study.works.map((w) => ({ type: "person" as const, id: study.self, work: w.id })),
      ...study.sees.map((s) => ({ type: "see" as const, id: s.id })),
      ...study.institutions.map((i) => ({ type: "institution" as const, id: i.id })),
      ...study.ideas.map((i) => ({ type: "idea" as const, id: i.id })),
    ];
    const links = all.map((selection) => write({ ...start(study), selection }));
    expect(new Set(links).size).toBe(all.length);
    links.forEach((link, i) => {
      expect(link).toMatch(/^[a-z0-9-]+$/i);
      expect(read(link)?.selection).toEqual(all[i]);
      expect(read(link)?.study).toBe(study);
    });
  });
  test("a link shared before the map held a second saint still leads to Palamas", () => {
    expect(read("person-akindynos--at-1344-50--off-family")).toMatchObject({ study: palamas, selection: { id: "person:akindynos" }, t: 1344.5 });
    expect(read("map--controversy--view-24265-40215-650")).toMatchObject({ study: palamas, selection: null, spot: { lon: 24.265 } });
  });
  test("a link to the fourth century keeps its year, a place west of Greenwich and its saint, even when the saint's name is lost", () => {
    const scene = { ...start(athanasius), t: 346.8, spot: { lon: -4.779, lat: 37.885, zoom: 6 } };
    expect(write(scene)).toBe("person-athanasius--athanasius--at-0346-80--view-w4779-37885-600");
    expect(read(write(scene))).toEqual(scene);
    expect(read("person-antony")?.study).toBe(athanasius);
  });
  test("a link keeps the moment, the beginning, the layers and the place on the map", () => {
    const scene = { ...start(), selection: null, t: 1344.56, beginning: beginnings[1]!, spot: { lon: 24.265, lat: 40.215, zoom: 6.5 } };
    scene.shown.kinds.delete("ally");
    scene.shown.letters = false;
    scene.shown.councils.set("event:adrianople-1346", false).set("event:constantinople-1351", true);
    expect(read(write(scene))).toEqual(scene);
    for (const on of [true, false]) {
      scene.shown.councils = new Map(palamas.councils.map((c) => [c.id, on]));
      expect(write(scene)).toContain(`--${on ? "on" : "off"}-councils`);
      expect(read(write(scene))).toEqual(scene);
    }
  });
  test("a link to nothing is refused, and an unknown part is passed over", () => {
    expect(read("person-nobody")).toBeUndefined();
    expect(read("nonsense")).toBeUndefined();
    expect(read("idea-theosis--dance")).toEqual({ ...start(), selection: { type: "idea", id: "concept:theosis" } });
    expect(read("")).toEqual(start());
  });
});

describe("playback", () => {
  const stays: Row[] = json("palamas/route.json").map((id: string) => json("palamas/stays.json").find((s: Row) => s.id === id));
  test("holds every stay for four seconds or more", () => {
    for (const { id, time } of stays) expect(advance(time.from, 3.99), id).toBeLessThanOrEqual(time.to);
  });
  test("never passes a month in under a second", () => {
    for (let t = 1295; t < 1368; t += 0.05) expect(advance(t, 1) - t).toBeLessThanOrEqual(1 / 12 + 1e-9);
  });
  test("steps through the councils and the stays, forwards and back", () => {
    for (const c of json("palamas/council-claims.json") as Row[]) expect(events.some((e) => e >= c.time.from && e - c.time.from < 0.015), c.id).toBe(true);
    const seen = [];
    for (let t: number | undefined = 1295; (t = nextEvent(t)) !== undefined; ) seen.push(t);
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
  test("reaches Athos in March 1320, with the two earlier dates kept beside it", () => {
    const dated = (json("palamas/stays.json") as Row[]).filter((s) => s.dispute === "dispute:palamas-enters-athos");
    expect(dated.map((s) => [s.id, s.preferred])).toEqual([["claim:palamas-at-vatopedi", true], ["claim:palamas-at-athos-1314", false], ["claim:palamas-at-athos-1316", false]]);
    expect(stays.filter((s) => s.dispute === "dispute:palamas-enters-athos").map((s) => s.id)).toEqual(["claim:palamas-at-vatopedi"]);
  });
});

describe("councils follow the timeline", () => {
  test.each(studies.map((s) => [s.id, s] as const))("each council of %s is on the map while it meets, and none is at every date", (_id, { councils, years, linger }: Study) => {
    for (const c of councils) {
      for (const t of [c.time.from, c.time.to]) expect(presence(c, t, linger), c.id).toBe(1);
      expect(presence(c, c.time.from - 0.2 * linger, linger), c.id).toBe(0);
      expect(presence(c, c.time.to + 0.4 * linger, linger), c.id).toBe(0);
      expect(presence(c, null, linger), c.id).toBe(0);
    }
    expect(councils.some((c) => presence(c, years.beginnings[0]!.at, linger) > 0)).toBe(false);
  });
  test("a switch set by hand wins over the date", () => {
    const [c] = palamas.councils;
    expect(strength(new Map([[c!.id, true]]), c!, 1300, palamas.linger)).toBe(1);
    expect(strength(new Map([[c!.id, false]]), c!, c!.time.from, palamas.linger)).toBe(0);
    expect(strength(new Map(), c!, c!.time.from, palamas.linger)).toBe(1);
  });
});

test.each(studies.map((s) => [s.id, s] as const))("everyone on the map of %s who gets a letter is there to receive it", (_id, { works, personById, self, stayAt }: Study) => {
  for (const w of works.filter((x) => x.kind === "letter" && x.person && x.person !== self)) {
    const { from, to } = w.time;
    expect([0.2, 0.5, 0.8].some((f) => stayAt(personById.get(w.person!)!, from + (to - from) * f)), w.id).toBe(true);
  }
});

describe("St. Athanasius", () => {
  const rows = (f: string) => json(`athanasius/${f}.json`) as Row[];
  const at = (who: string, t: number | null) => athanasius.standing(`person:${who}`, t).kind;
  test("shares no id with the records of Palamas", () => {
    for (const f of ["entities", "sources", "places", "disputes", "relationships"]) expect(rows(f).filter((r) => (json(`${f}.json`) as Row[]).some((o) => o.id === r.id)), f).toEqual([]);
    expect(athanasius.people.filter((p) => palamas.personById.has(p.id))).toEqual([]);
  });
  test("holds the people, the councils, the writings and the five exiles", () => {
    expect([athanasius.people, athanasius.councils, athanasius.works, athanasius.exiles].map((x) => x.length)).toEqual([37, 14, 19, 5]);
    expect(athanasius.councils.filter((c) => c.signers.length).map((c) => [c.short, c.signers.length])).toEqual([["Nicaea 325", 206], ["Serdica 343", 50], ["Philippopolis 343", 49]]);
  });
  test("keeps all twelve disputes open: every reading on show, and no more than one preferred", () => {
    expect(athanasius.questions).toHaveLength(12);
    for (const q of athanasius.questions) for (const c of q.readings) expect(c.assessment, c.id).toBe("disputed");
    const free = athanasius.questions.filter((q) => !q.readings.some((c) => c.preferred)).map((q) => q.id);
    expect(free).toEqual(["dispute:contra-gentes-date", "dispute:athanasius-violence"]);
  });
  test("lets emperors and accusers change sides", () => {
    expect([338, 340, 350, 356, 362].map((t) => at("constantius", t))).toEqual([null, "opponent", "patron", "opponent", "opponent"]);
    expect([334, 336].map((t) => at("constantine", t))).toEqual(["patron", "opponent"]);
    expect([336, 348, 355].map((t) => at("ursacius", t))).toEqual(["opponent", "ally", "opponent"]);
    expect(athanasius.turned.map((id) => id.replace("person:", "")).sort()).toEqual(["arsenius", "constantine", "constantius", "ischyras", "john-archaph", "julian", "ursacius", "valens-emperor", "valens-mursa"]);
  });
  test("uses every statement once, and gives a section or page for each one it read", () => {
    const acts = rows("council-acts").flatMap((a) => [...a.synopsis, ...[...a.decisions, ...a.definitions, ...a.canons.issued, ...a.canons.cited].map((x: Row) => x.claim)]);
    expect(acts).toEqual(rows("council-act-claims").map((c) => c.id));
    expect(rows("life").flatMap((c) => c.claims)).toEqual(rows("life-claims").map((c) => c.id));
    const dated = rows("life").filter((c) => c.time);
    expect(dated.map((c) => c.at)).toEqual(dated.map((c) => c.at).sort((a, b) => a - b));
  });
  test("draws no point for a place that is only a region", () => {
    const vague = athanasius.route.filter((s) => s.place.region).map((s) => s.place.id);
    expect(vague).toEqual(["place:thebaid", "place:lower-egypt", "place:whereabouts-unknown", "place:whereabouts-unknown", "place:chaereu", "place:new-river-villa"]);
  });
  test("plays in under twelve minutes, holds every stay for four seconds, and reaches the end", () => {
    const { advance } = athanasius.play;
    for (const s of athanasius.route) expect(advance(s.time.from, 3.99), s.claim.id).toBeLessThanOrEqual(s.time.to);
    expect(advance(298.6, 12 * 60)).toBeGreaterThan(373);
    expect(advance(298.6, 4 * 60)).toBeLessThan(373);
  });
  test("is found by the same search as Palamas", () => {
    expect(search(studies, "Serdica")[0]).toMatchObject({ id: "event:serdica-343" });
    expect(search(studies, "Akindynos")[0]!.study).toBe(palamas);
  });
});

describe("St. Maximus", () => {
  const rows = (f: string) => json(`maximus/${f}.json`) as Row[];
  const at = (who: string, t: number | null) => maximus.standing(`person:${who}`, t).kind;
  test("shares no id with the other two saints", () => {
    for (const f of ["entities", "sources", "places", "disputes", "relationships"]) {
      const others = [...json(`${f}.json`), ...json(`athanasius/${f}.json`)] as Row[];
      expect(rows(f).filter((r) => others.some((o) => o.id === r.id)), f).toEqual([]);
    }
  });
  test("holds the people, the councils, the writings and the three exiles", () => {
    expect([maximus.people, maximus.councils, maximus.works, maximus.exiles].map((x) => x.length)).toEqual([24, 6, 20, 3]);
    expect(maximus.councils.filter((c) => c.signers.length).map((c) => [c.short, c.signers.length])).toEqual([["Lateran 649", 109], ["Constantinople 680", 166]]);
  });
  test("keeps all ten disputes open: every reading on show, and no more than one preferred", () => {
    expect(maximus.questions).toHaveLength(10);
    for (const q of maximus.questions) for (const c of q.readings) expect(c.assessment, c.id).toBe("disputed");
    expect(maximus.questions.filter((q) => q.readings.some((c) => c.preferred)).map((q) => q.id)).toEqual(["dispute:cyprus-synod-date", "dispute:anastasius-death", "dispute:schemaris-site"]);
  });
  test("follows the exiles as the documents tell it", () => {
    const where = (who: string, t: number) => rows("stays").filter((s) => s.entity === `person:${who}` && s.time.from <= t && t <= s.time.to).map((s) => s.place);
    expect([646, 650, 656.65, 664].map((t) => where("anastasius-apocrisiarius", t))).toEqual([["place:constantinople"], ["place:trebizond"], ["place:mesembria"], ["place:thusume"]]);
    /* Patriarch Paul spoke up for the pope and died on 27 December 653, so the pope was tried before that. */
    expect(where("pope-martin", 653.97)).toEqual(["place:constantinople"]);
    expect(where("pope-martin", 655)).toEqual(["place:cherson"]);
  });
  test("lets Pyrrhus change sides three times", () => {
    expect([634, 640, 646, 650].map((t) => at("pyrrhus", t))).toEqual(["ally", "opponent", "ally", "opponent"]);
    expect([634.5, 638].map((t) => at("sergius-constantinople", t))).toEqual(["patron", "opponent"]);
  });
  test("uses every statement once, in the order of his life", () => {
    const acts = rows("council-acts").flatMap((a) => [...a.synopsis, ...[...a.decisions, ...a.definitions, ...a.canons.issued, ...a.canons.cited].map((x: Row) => x.claim)]);
    expect(acts).toEqual(rows("council-act-claims").map((c) => c.id));
    expect(rows("life").flatMap((c) => c.claims)).toEqual(rows("life-claims").map((c) => c.id));
    const dated = rows("life").filter((c) => c.time);
    expect(dated.map((c) => c.at)).toEqual(dated.map((c) => c.at).sort((a, b) => a - b));
  });
  test("holds every stay for four seconds, and reaches the end in under twelve minutes", () => {
    const { advance } = maximus.play;
    for (const s of maximus.route) expect(advance(s.time.from, 3.99), s.claim.id).toBeLessThanOrEqual(s.time.to);
    expect(advance(580.1, 12 * 60)).toBeGreaterThan(681);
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
  ["a journey out of order", (d) => { d.studies[0]!.route.reverse(); }, /starts before/],
  ["a place with half its coordinates", (d) => { (d.places[0] as Row).lat = null; }, /go together/],
  ["a signature at an unknown council", (d) => { (d.signatures[0] as Row).event = "event:nowhere"; }, /unknown council/],
  ["a signature with no page", (d) => { (d.signatures[0] as Row).locator = ""; }, /locator/],
  ["a council nobody placed or dated", (d) => { d.claims = d.claims.filter((c) => (c as Row).id !== "claim:constantinople-1368-took-place"); }, /where and when/],
  ["a council that does not say what it did", (d) => { d.acts.pop(); }, /nothing says what it did/],
  ["a council with no canons and no note", (d) => { (d.acts[0] as Row).canonNote = null; }, /no canons needs a note/],
  ["a council with no definitions and no note", (d) => { Object.assign(d.acts[0] as Row, { definitions: [], definitionNote: null }); }, /no definitions needs a note/],
  ["a decision borrowed from another council", (d) => { (d.acts[0] as Row).decisions[0].claim = (d.acts[1] as Row).decisions[0].claim; }, /no statement/],
  ["a work nobody dated", (d) => { d.claims = d.claims.filter((c) => (c as Row).id !== "claim:wrote-letter-anna"); }, /when it was written/],
  ["a letter to nobody", (d) => { (d.works as Row[]).find((w) => w.kind === "letter")!.to = null; }, /recipient/],
  ["a letter sent to an unknown place", (d) => { (d.works as Row[]).find((w) => w.place)!.place = "place:nowhere"; }, /unknown place/],
  ["an institution with no place", (d) => { (d.topics as Row[]).find((t) => t.kind === "monastery")!.place = null; }, /needs a place/],
  ["a see entered as a monastery", (d) => { (d.topics as Row[]).find((t) => t.kind === "see")!.kind = "monastery"; }, /cannot be a/],
  ["a statement about an idea with no source", (d) => { claim(d, "claim:theosis-1").evidence = []; }, /needs a source/],
  ["a chapter that repeats a statement nobody entered", (d) => { (d.studies[0]!.life as Row[])[1]!.claims = ["claim:nothing"]; }, /no statement/],
  ["a chapter that points to someone with no panel", (d) => { (d.studies[0]!.life as Row[])[1]!.mentions = ["person:nobody"]; }, /no panel/],
  ["an idea that repeats a statement nobody entered", (d) => { (d.topics as Row[]).find((t) => t.kind === "idea")!.sections[0].claims = ["claim:nothing"]; }, /no statement/],
  ["an idea that names no scholar to follow", (d) => { delete (d.topics as Row[]).find((t) => t.kind === "idea")!.guides; }, /names the scholars/],
  ["an idea that follows a work it never draws on", (d) => { (d.topics as Row[]).find((t) => t.kind === "idea")!.guides[0].source = "source:rigo-1993"; }, /no statement draws on it/],
  ["an institution tied to no person", (d) => { d.relationships = d.relationships.filter((r) => (r as Row).object !== "institution:vatopedi"); }, /tied to no person/],
  ["an exile by someone the map does not hold", (d) => { (d.studies[1]!.exiles as Row[])[0]!.by = "person:nobody"; }, /not on the map/],
  ["a road through a place the map cannot draw", (d) => { delete (d.places as Row[]).find((p) => p.id === "place:thebaid")!.region; }, /cannot draw/],
  ["a region for a place that has a point", (d) => { (d.places[0] as Row).region = { lat: 1, lon: 1, km: 1 }; }, /stands in for/],
  ["a link with Athanasius that has no time", (d) => { delete claim(d, "claim:julius-received-athanasius").time; }, /needs a time/],
  ["an unknown field", (d) => { claim(d).certainty = "high"; }, /certainty/],
];

describe("bad entries are refused", () => {
  test.each(refused)("%s", (_name, spoil, message) => {
    const d = data();
    spoil(d);
    expect(check(d).join("\n")).toMatch(message);
  });
});

describe("the acts told step by step", () => {
  const files = readdirSync(new URL("../data/acts", import.meta.url)).map((f) => f.replace(".json", ""));
  test.each(files)("%s", (id) => {
    const file: ActsFile = json(`../../data/${id.replaceAll("-", "_")}_acts.json`);
    const guide: Guide = json(`acts/${id}.json`);
    const acts = createActs(file, guide);
    const steps = new Set(file.sessions.flatMap((s) => s.beats.map((_, i) => `${s.id}-${i + 1}`)));
    file.sessions.forEach((s, si) => {
      if (s.list) expect(guide.kinds, s.id).toHaveProperty(s.list.kind);
      s.beats.forEach((b, bi) => {
        for (const seeId of (b.map.hl ?? []).flatMap((h) => h.ids)) expect(acts.byId.has(seeId), `${b.t}: ${seeId}`).toBe(true);
        for (const l of acts.linksOf(b.map)) expect(acts.byId.has(l.to) && acts.linked(l).length > 0, b.t).toBe(true);
        expect(acts.draw([si, bi]).length, b.t).toBeGreaterThan(0);
        expect(acts.legend([si, bi]).length, b.t).toBeGreaterThan(0);
      });
    });
    for (const a of guide.accused ?? []) expect([a.named, a.read, a.condemned].every((x) => steps.has(x)), a.name).toBe(true);
  });
});
