/* Builds what the search of the whole site reads: data/site/search.json (men, cities, councils, people, ideas, writings, pages),
   data/site/search-texts.json (what the councils did, and what the panels say) and data/site/same-man.json (who stands in more than one list).
   Run "node scripts/make_search_data.mjs" after a change in a council, a city, the corrections or data/search. npm test fails if a file is out of date. */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const data = new URL("../data/", import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, data), "utf8"));
const has = (path) => existsSync(new URL(path, data));
const readIf = (path, other) => (has(path) ? read(path) : other);

/* Two entries with one name and one city are taken for one man up to this many years apart. */
export const LIKELY = 25;
/* Beyond that, and up to here, the page says only that they may be. */
export const FARTHEST = 45;

const isRow = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const merge = (a, b) => Object.entries(b).reduce((next, [k, v]) => ({ ...next, [k]: isRow(v) && isRow(next[k]) ? merge(next[k], v) : v }), a);
const plain = (s) => (s ?? "").normalize("NFD").replace(/\p{M}/gu, "").replace(/[ʿʾ’‘']/g, "").replace(/ı/g, "i").toLowerCase();

/* Entries that name an office and no man. */
const nameless = (name) => !name || /^(No bishop named|(Arch)?[Bb]ishop of |Abbot of |Metropolitan \(name|Archbishop \(name|Patriarch of |Unnamed|Name not|—)/.test(name) || /name (is )?not (given|known)/i.test(name);
const words = (s) => plain(s).replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
/* "Yoḥannan (John)" can be found under either name. "Megas (standing in for …)" cannot be found under the other man's. */
export function namesOf(name) {
  const inside = [...name.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]).filter((t) => !/\b(for|by|of|in|place|title|MS)\b|\d/.test(t)).map((t) => t.replace(/^var\. /, ""));
  const main = name.replace(/\([^)]*\)|\[[^\]]*\]/g, "").replace(/^(St\.?|Mar|Pope) /, "").replace(/^(\S+) of .*/, "$1");
  return new Set([main, ...inside].flatMap((t) => t.split(/[/,]/)).map(words).filter(Boolean));
}
const meets = (a, b) => [...a].some((x) => b.has(x));
const cityOf = (see) => see.replace(/\s*[[(].*?[\])]/g, "").replace(/\s*\(.*$/, "").trim() || see;
const firstWord = (see) => words(cityOf(see)).replace(/^(flavia|sancta) /, "");

const HOLDS = /Metropolitan|[Bb]ishop|Patriarch|Pope|Primate|Catholicos|Suffragan|Excommunicated/;
const NOT = /Former|elect|Vicar|[Ll]egate|Presbyter/;
const holder = (r) => HOLDS.test(r.rank) && !NOT.test(r.rank);

function loadRecords() {
  const { councils } = read("site/councils.json");
  const sets = new Map(read("attestations/corrections.json").map((c) => [c.record, c.set]));
  const { countries } = read("attestations/wording-rules.json");
  const saints = new Set(read("saint-signers.json").map((s) => s.id));
  const records = [];
  const unplaced = [];
  councils.forEach((c, at) => {
    const file = read(`attestations/councils/${c.data.replace("_sees.geojson", ".json")}`);
    for (const raw of file.records) {
      const r = merge(raw, sets.get(raw.id) ?? {});
      const name = r.person.name;
      const variants = [].concat(r.see.variants ?? []).join(", ");
      records.push({
        id: r.id, at, year: c.year, name, nameless: nameless(name), names: name ? namesOf(name) : new Set(), saint: saints.has(r.id), rank: r.rank,
        original: r.person.name_original ?? r.person.name_syriac ?? null, see: r.see.name, province: r.see.province ?? "", variants: /^No variant/.test(variants) ? "" : variants,
        modern: [r.location.modern_locality, countries[r.location.modern_country] ?? r.location.modern_country].filter(Boolean).join(", "),
        pleiades: r.location.pleiades_id, lat: r.location.lat, lon: r.location.lon, tier: r.location.tier, place: r.place, basis: r.stance?.basis ?? "",
      });
    }
    const checks = readIf("attestations/edition-checks.json", {})[c.data.replace("_sees.geojson", ".json")];
    const fixed = new Map(checks?.unplaced.map((u) => [u.entry, u.set]));
    const meta = file.header.metadata ?? {};
    (meta.unmapped_entries ?? meta.unmapped_signatories ?? []).forEach((u, i) => unplaced.push({ ...u, ...fixed.get(i), at, i }));
  });
  return { councils, records, unplaced };
}

/* Two entries stand for one city if the gazetteer says so, or if they share its name and lie in one province or close together. */
function oneCity(a, b) {
  if (a.pleiades && b.pleiades) return a.pleiades === b.pleiades;
  if (firstWord(a.see) !== firstWord(b.see)) return false;
  const near = a.lat !== null && b.lat !== null && Math.hypot(a.lat - b.lat, (a.lon - b.lon) * 0.8) < 1;
  return near || (!!a.province && plain(a.province) === plain(b.province));
}

/* Which entries are the same man. Every step from one council to the next has its own degree: stated, probable or doubtful. */
export function joinMen({ councils, records }) {
  const rules = read("search/same-man.json");
  const byId = new Map(records.map((r) => [r.id, r]));
  const key = (a, b) => [a, b].sort().join(" ");
  const need = (id) => { if (!byId.has(id)) throw new Error(`data/search/same-man.json: there is no record ${id}`); return byId.get(id); };
  const written = [["stated", "stated"], ["spelling", "probable"], ["doubtful", "doubtful"], ["apart", null]];
  const byHand = new Map(written.flatMap(([list, degree]) => rules[list].map(({ records: [a, b], why }) => { need(a); need(b); return [key(a, b), { degree, why: why ?? "One name in two spellings, and the same city." }]; })));
  Object.keys(rules.weak).forEach(need);

  const hits = new Map();
  const add = (k, r) => (hits.get(k) ?? hits.set(k, []).get(k)).push(r);
  for (const r of records) {
    if (r.pleiades) add(`p${r.pleiades}`, r);
    add(`n${firstWord(r.see)}`, r);
  }
  const mates = (r) => [...new Set([...(hits.get(`p${r.pleiades}`) ?? []), ...(hits.get(`n${firstWord(r.see)}`) ?? [])])].filter((o) => o !== r && oneCity(r, o));

  const steps = [];
  for (const a of records) {
    if (a.nameless) continue;
    const city = mates(a);
    const same = (o) => !o.nameless && meets(a.names, o.names);
    const spelled = (o) => byHand.get(key(a.id, o.id))?.degree;
    const later = city.filter((o) => o.at > a.at && o.year - a.year <= FARTHEST && (same(o) || spelled(o)) && spelled(o) !== null);
    if (!later.length) continue;
    const next = Math.min(...later.map((o) => o.at));
    for (const b of later.filter((o) => o.at === next)) {
      if (byHand.has(key(a.id, b.id))) continue;
      const gap = b.year - a.year;
      const rival = city.concat(a).filter((o) => o !== a && o !== b && same(o) && (o.at === a.at || o.at === b.at));
      const between = city.find((o) => !same(o) && !o.nameless && holder(o) && !spelled(o) && o.year > a.year && o.year < b.year);
      const why = rules.weak[a.id] ?? rules.weak[b.id]
        ?? (rival.length ? "One of the two lists has the name twice for this city."
          : between ? `The same name and city, but the list of ${between.year} has ${between.name} there.`
          : !holder(a) || !holder(b) ? "The same name and city, but not a bishop in both lists."
          : gap > LIKELY ? `The same name and city, but ${gap} years lie between.` : null);
      /* Price and Gaddis say of each bishop at Chalcedon whether he had been at Ephesus two years before. */
      const told = councils[a.at].id === "ephesus-449" && councils[b.at].id === "chalcedon-451" && /part in Ephesus II \(listed|listed at Ephesus II|with Dioscorus at Ephesus in 449|deposed at Ephesus in 449/.test(b.basis);
      if (told) steps.push({ a, b, degree: "stated", why: "The record of Chalcedon says that he had been part of the council of Ephesus in 449." });
      else steps.push({ a, b, degree: why ? "doubtful" : "probable", why: why ?? `The same name and the same city, ${gap === 0 ? "in the same year" : gap === 1 ? "a year apart" : `${gap} years apart`}.` });
    }
  }
  for (const [list, degree] of written) if (degree) for (const { records: [x, y] } of rules[list]) {
    const [a, b] = [need(x), need(y)].sort((p, q) => p.at - q.at);
    steps.push({ a, b, ...byHand.get(key(x, y)) });
  }

  /* A man is every entry that stated and probable steps join. Doubtful steps never join. */
  const root = new Map(records.map((r) => [r.id, r.id]));
  const top = (id) => (root.get(id) === id ? id : top(root.get(id)));
  for (const s of steps) if (s.degree !== "doubtful") root.set(top(s.b.id), top(s.a.id));
  const men = new Map();
  for (const r of records) { const t = top(r.id); (men.get(t) ?? men.set(t, []).get(t)).push(r); }
  const groups = [...men.values()].map((m) => m.sort((p, q) => p.at - q.at));
  const manOf = new Map(groups.flatMap((m, i) => m.map((r) => [r.id, i])));
  for (const m of groups) {
    const lists = m.map((r) => r.at);
    if (new Set(lists).size < lists.length) throw new Error(`One man twice in a list: ${m.map((r) => `${r.id} ${r.name}`).join(", ")}`);
  }
  const doubts = steps.filter((s) => s.degree === "doubtful" && manOf.get(s.a.id) !== manOf.get(s.b.id));
  return { groups, manOf, doubts, steps: steps.filter((s) => s.degree !== "doubtful"), people: rules.people };
}

/* The address of a person, council, idea or work on the map of the saints. */
const STUDIES = [["athanasius", "--athanasius"], ["maximus", "--maximus"], ["palamas", ""]];
const SELF = { athanasius: "athanasius", maximus: "maximus", palamas: "gregory-palamas" };
const tail = (id) => id.slice(id.indexOf(":") + 1);

export function searchData() {
  const loaded = loadRecords();
  const { councils, records, unplaced } = loaded;
  const { groups, manOf, doubts, steps, people } = joinMen(loaded);
  const stepInto = new Map();
  for (const s of steps) if (!stepInto.has(s.b.id) || s.degree === "stated") stepInto.set(s.b.id, s);
  const own = (r) => `${r.saint && !/^St\.? /.test(r.name) ? "St. " : ""}${r.name}`;
  const uniq = (list) => [...new Set(list.filter(Boolean))];

  const entities = new Map(["entities.json", "athanasius/entities.json", "maximus/entities.json"].flatMap(read).map((e) => [e.id, e.name]));
  const onMap = new Map();
  for (const [slug, ids] of Object.entries(people)) if (Array.isArray(ids)) for (const id of ids) {
    if (!manOf.has(id)) throw new Error(`data/search/same-man.json: there is no record ${id}`);
    onMap.set(slug, manOf.get(id));
  }

  const men = groups.map((m) => {
    const main = m.find((r) => r.saint || /^St\.? /.test(r.name ?? "")) ?? m[0];
    const name = main.nameless ? main.name ?? "No bishop named" : own(main);
    /* Two spellings of one city are one city. A man who moved has two. */
    const homes = m.filter((r, i) => !m.slice(0, i).some((o) => oneCity(o, r)));
    const sees = uniq(homes.map((r) => cityOf(r.see)));
    const extra = uniq([...m.map((r) => r.name), ...m.map((r) => r.original), ...m.map((r) => r.see), ...m.map((r) => r.variants), ...m.map((r) => r.province)]).filter((x) => x !== name && !sees.includes(x));
    return {
      n: name, s: sees.join(", later "), m: m.find((r) => r.modern)?.modern ?? "", k: extra.join(" · "),
      /* The holder of a great see comes before others of his name. */
      ...(m.some((r) => /Major See|^Patriarch|^Pope|^Catholicos/.test(r.rank)) && { g: 1 }),
      r: m.map((r) => { const step = stepInto.get(r.id); return [r.id, r.at, ...(step && m.includes(step.a) ? [step.degree === "stated" ? 2 : 1, step.why] : [])]; }),
    };
  });
  for (const d of doubts) {
    const [a, b] = [manOf.get(d.a.id), manOf.get(d.b.id)];
    for (const [one, other, r] of [[a, b, d.b], [b, a, d.a]]) (men[one].p ??= []).push([other, r.id, r.at, d.why]);
  }

  /* People on the maps of the saints. One who is in the lists too is one entry with them. */
  const others = [];
  const cards = { palamas: "people.json", athanasius: "athanasius/people.json", maximus: "maximus/people.json" };
  const texts = [];
  const pageOfEvent = new Map();
  for (const c of councils) for (const e of read(`councils/${c.id}.json`).story?.events ?? []) pageOfEvent.set(e, c.id);
  const indexOf = new Map(councils.map((c, i) => [c.id, i]));
  const facesOf = new Set(readdirSync(new URL("../src/portraits", import.meta.url)).filter((f) => f.endsWith("-face.webp")).map((f) => f.replace("-face.webp", "")));

  for (const [study, suffix] of STUDIES) {
    const link = (kind, id) => `atlas.html#${kind}-${tail(id)}${suffix}`;
    for (const p of read(cards[study])) {
      const slug = tail(p.person);
      const entry = { t: "person", n: entities.get(p.person), d: p.role, h: link("person", p.person), ...(facesOf.has(slug) && { f: slug }) };
      if (onMap.has(slug)) Object.assign(men[onMap.get(slug)], { a: entry.h, d: p.role, n: entry.n, k: uniq([men[onMap.get(slug)].n, men[onMap.get(slug)].k]).join(" · "), ...(entry.f && { f: entry.f }) });
      else others.push(entry);
    }
    const claims = (file) => new Map(readIf(`${study}/${file}.json`, []).map((c) => [c.id, c]));
    const say = (c) => c.evidence.map((e) => e.says).filter(Boolean).join(" ");
    for (const c of read(`${study}/councils.json`)) if (!pageOfEvent.has(c.event)) others.push({ t: "council", n: entities.get(c.event), d: c.outcome, h: link("council", c.event) });
    const dated = new Map(readIf(`${study}/work-claims.json`, []).map((c) => [c.entity, c.time?.label]));
    for (const w of read(`${study}/works.json`)) others.push({ t: "work", n: entities.get(w.work), d: [entities.get(`person:${SELF[study]}`), dated.get(w.work)].filter(Boolean).join(", "), h: link("work", w.work) });
    const topics = claims("topic-claims");
    for (const [file, kind] of [["ideas", "idea"], ["institutions", "institution"]]) for (const i of readIf(`${study}/${file}.json`, [])) {
      others.push({ t: kind, n: entities.get(i.topic), d: study === "palamas" ? "On the map of St. Gregory Palamas" : `On the map of ${entities.get(`person:${SELF[study]}`)}`, h: link(kind, i.topic) });
      for (const s of i.sections) for (const c of s.claims) texts.push([entities.get(i.topic), s.title, say(topics.get(c)), link(kind, i.topic)]);
    }
    const told = claims("life-claims");
    for (const chapter of read(`${study}/life.json`)) for (const c of chapter.claims) texts.push([entities.get(`person:${SELF[study]}`), chapter.title, say(told.get(c)), link("person", `person:${SELF[study]}`)]);
  }

  /* What the councils did, in the words of their pages. */
  for (const study of readdirSync(data).filter((f) => has(`${f}/council-acts.json`))) {
    const names = new Map(readIf(`${study}/entities.json`, []).map((e) => [e.id, e.name]));
    const claims = new Map(read(`${study}/council-act-claims.json`).map((c) => [c.id, c]));
    for (const a of read(`${study}/council-acts.json`)) {
      const council = pageOfEvent.get(a.event);
      const where = council === undefined ? (names.get(a.event) ?? entities.get(a.event)) : indexOf.get(council);
      const suffix = STUDIES.find(([s]) => s === study)?.[1] ?? "";
      const put = (title, id) => {
        const c = claims.get(id);
        const text = c.evidence.map((e) => e.says).filter(Boolean).join(" ");
        texts.push([where, title, text, council ? `${council}.html#${tail(id)}` : `atlas.html#council-${tail(a.event)}${suffix}`]);
      };
      a.synopsis.forEach((id) => put("What happened", id));
      for (const list of [a.decisions, a.definitions, a.canons.issued, a.canons.cited]) for (const x of list) put(x.name, x.claim);
      for (const e of a.reception?.episodes ?? []) for (const x of e.accounts) put(e.name, x.claim);
    }
  }

  /* Cities. Those with a page of their own open there, and those on the map of the patriarchates open on it. */
  const pages = readIf("site/cities.json", []).map((c) => ({ id: c.id, places: new Set(read(`cities/${c.id}.json`).places), also: new Set(read(`cities/${c.id}.json`).also ?? []), name: c.name }));
  const towns = new Map(read("site/spread.json").towns.flatMap((t) => t.lists.map(([, r]) => [r, t])));
  const cities = [];
  const seen = new Set();
  const byPlace = new Map();
  for (const r of records) {
    const page = pages.find((p) => p.places.has(r.place) || p.also.has(r.id));
    /* An entry placed only in its province says nothing about where the city is, so it is kept by name and province. */
    const k = page ? `page:${page.id}` : r.pleiades ? `p${r.pleiades}` : `n${firstWord(r.see)}|${plain(r.province)}`;
    (byPlace.get(k) ?? byPlace.set(k, { page, rows: [] }).get(k)).rows.push(r);
  }
  for (const { page, rows } of byPlace.values()) {
    const lists = uniq(rows.map((r) => `${r.at}`)).map(Number);
    if (lists.length < 2 && !page) continue;
    const counts = new Map();
    for (const r of rows) counts.set(cityOf(r.see), (counts.get(cityOf(r.see)) ?? 0) + 1);
    const name = page?.name ?? [...counts].sort((a, b) => b[1] - a[1])[0][0];
    const town = rows.map((r) => towns.get(r.id)).find(Boolean);
    seen.add(town?.id);
    cities.push({
      n: name, m: rows.find((r) => r.modern)?.modern ?? "", k: uniq(rows.flatMap((r) => [r.see, r.variants, r.province])).filter((x) => x !== name).join(" · "),
      ...(page ? { h: `city-${page.id}.html` } : town && { h: `patriarchates.html#${Math.max(town.first, councils[lists[0]].year <= 787 ? councils[lists[0]].year : town.first)}/${town.id}` }),
      r: lists.sort((a, b) => a - b).map((at) => [rows.find((r) => r.at === at).id, at, rows.filter((r) => r.at === at).length]),
    });
  }
  for (const t of read("site/spread.json").towns) if (!seen.has(t.id) && !t.lists.length) cities.push({ n: t.name, m: t.modern, k: [t.province, ...(t.other ?? [])].filter(Boolean).join(" · "), d: `Christians on record by ${t.early?.by ?? t.first}`, h: `patriarchates.html#${t.first}/${t.id}`, r: [] });

  const acts = readdirSync(new URL("acts", data)).map((f) => f.replace(".json", ""));
  const pagesOf = [
    { t: "page", n: "The map of the saints", d: "St. Athanasius, St. Maximus and St. Gregory Palamas, with the people around them", h: "atlas.html" },
    { t: "page", n: "Patriarchates and the spread of Christianity", d: "From the first communities to 787, year by year", h: "patriarchates.html" },
    { t: "page", n: "Method and sources", d: "Works cited, corrections and how the atlas is checked", h: "method.html" },
    { t: "page", n: "When did St. Gregory Palamas die?", d: "The dispute over 1357 and 1359", h: "palamas-death-date.html" },
    ...acts.map((id) => ({ t: "page", n: `The acts of ${councils[indexOf.get(id)].name}, step by step`, d: `${councils[indexOf.get(id)].year}, session by session`, h: `${id}-acts.html` })),
    ...(pages.length ? [{ t: "page", n: "Cities", d: "All the cities with a page of their own", h: "cities.html" }] : []),
  ];

  const inMoreLists = groups.map((m, i) => ({ m, i })).filter(({ m, i }) => m.length > 1 || men[i].p);
  return {
    search: {
      councils: councils.map((c) => c.id), men, cities, others: [...others, ...pagesOf],
      unplaced: unplaced.map((u) => [u.name, u.see_as_written && u.see_as_written !== "—" ? u.see_as_written : "", u.at, u.note ?? "", u.i]),
    },
    texts,
    /* For the card of one record on a council page: the other lists he is in, and those he may be in. */
    same: Object.fromEntries(inMoreLists.flatMap(({ m, i }) => m.map((r) => [r.id, {
      with: m.filter((o) => o !== r).map((o) => ({ record: o.id, council: councils[o.at].id, name: o.name, see: cityOf(o.see) })),
      steps: men[i].r.filter((x) => x[2]).map(([id, , degree, why]) => ({ record: id, stated: degree === 2, why })),
      perhaps: (men[i].p ?? []).map(([, id, at, why]) => { const o = records.find((x) => x.id === id); return { record: id, council: councils[at].id, name: o.name, see: cityOf(o.see), why }; }),
    }]))),
    counts: { likely: LIKELY, farthest: FARTHEST, men: men.length, joined: groups.filter((m) => m.length > 1).length, entries: groups.filter((m) => m.length > 1).reduce((n, m) => n + m.length, 0), stated: steps.filter((s) => s.degree === "stated").length, probable: steps.filter((s) => s.degree === "probable").length, doubtful: doubts.length, cities: cities.length, texts: texts.length, others: others.length, unplaced: unplaced.length },
  };
}

/* One entry on a line, so that a change can be read. */
const lines = (v) => (Array.isArray(v) ? `[\n${v.map((x) => JSON.stringify(x)).join(",\n")}\n]` : `{\n${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${Array.isArray(x) ? lines(x) : JSON.stringify(x)}`).join(",\n")}\n}`);
export const filesOf = ({ search, texts, same, counts }) => ({ "site/search.json": `${lines(search)}\n`, "site/search-texts.json": `${lines(texts)}\n`, "site/same-man.json": `${lines(same)}\n`, "site/same-man-counts.json": `${JSON.stringify(counts, null, 1)}\n` });

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const made = searchData();
  for (const [path, text] of Object.entries(filesOf(made))) writeFileSync(new URL(path, data), text);
  console.log(made.counts);
}
