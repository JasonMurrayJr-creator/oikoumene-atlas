/* Joins the words in data/cities with the council records, and writes what each city's page loads to data/site/cities, the list of all the cities, and the small HTML page of each.
   Run "node scripts/make_city_data.mjs" after a change in a city, a council or the corrections. npm test fails if a file is out of date. */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";

const data = new URL("../data/", import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, data), "utf8"));
const { councils } = read("site/councils.json");
const where = read("city-places.json");
const said = read("council-words.json");
const corrections = new Map(read("attestations/corrections.json").map((c) => [c.record, c.set]));
const records = councils.flatMap((c) => read(`attestations/councils/${c.data.replace("_sees.geojson", ".json")}`).records.map((r) => ({ ...r, council: c })));

export const cities = readdirSync(new URL("cities", data)).map((f) => f.replace(".json", ""));
const placeOf = (council) => where.councils[council] ?? council.replace(/-\d+$/, "");
const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/* A long stretch of years with no record of the city: which councils the atlas holds from it. */
const LONG = 80;
function silence(name, after, before, note) {
  const held = councils.filter((c) => c.year > after && c.year < before);
  const city = (c) => c.where.split(/,| · | and /)[0];
  const met = [...new Set(held.map(city))];
  const none = `None of their lists in the atlas has a bishop of ${name}.`;
  const said = !held.length ? "The atlas holds no council from these years."
    : held.length === 1 ? `The atlas holds one council from these years, which met in ${met[0]} in ${held[0].year}. It has no bishop of ${name} there.`
    : held.length === 2 ? `The two councils the atlas holds from these years met in ${list(met)}. ${none.replace("None", "Neither").replace("lists in the atlas has", "lists has")}`
    : met.length === 1 ? `The ${held.length} councils the atlas holds from these years all met in ${met[0]}. ${none}`
    : met.length <= 6 ? `The ${held.length} councils the atlas holds from these years met in ${list(met)}. ${none}`
    : `The atlas holds ${held.length} councils from these years, from ${city(held[0])} in ${held[0].year} to ${city(held.at(-1))} in ${held.at(-1).year}. ${none}`;
  return { after, before, text: note ? `${note} ${said}` : said };
}

/* The words for a record that has none of its own: what data/council-words.json says of his part in that council. A key is his role, the first words of it, or "|" and his party, and "*" is everyone else. */
function plain(r) {
  const all = said[r.council.id] ?? {};
  const role = r.council_role ?? "";
  const start = Object.keys(all).filter((k) => !/^[|*]/.test(k) && role.startsWith(k)).sort((a, b) => b.length - a.length)[0];
  return all[start] ?? all[`|${r.stance?.party}`] ?? all["*"];
}

/* Two records of one city whose bishops share a name, at most this many years apart, may be one man. */
const LIFE = 30;
const names = (name) => name.normalize("NFD").replace(/[^\p{L}\s]/gu, "").toLowerCase().split(/\s+/).filter((w) => w.length > 2);
const alike = (a, b) => (a.year < 1400 ? names(a.person)[0] === names(b.person)[0] : a.person === b.person) && !/^(Name|The) /.test(a.person);

/* An entry for every record of the city without one, in the order of the councils. `more` holds what is known of single records: words to add (`add`) or to use instead (`text`), and any field of an entry. */
function complete(id, entries, more, found) {
  const told = new Set(entries.flatMap((e) => [e.record, ...(e.with ?? [])]));
  const out = [...entries];
  const person = (e) => ({ year: found.get(e.record).year, person: e.person ?? found.get(e.record).person });
  for (const [record, { r }] of found) {
    if (told.has(record)) continue;
    const { add, ...own } = more[record] ?? {};
    const base = plain(r);
    if (!base) throw new Error(`${id}: no words yet for ${record}. Add them to the city, or the part "${r.council_role}" (party ${r.stance?.party}) of ${r.council.id} to data/council-words.json`);
    const e = { record, ...base, ...own };
    const before = (x) => found.get(x.record).year < r.council.year;
    if (e.maybe === undefined && !e.same && !e.none) e.maybe = out.filter((x) => !x.none && before(x) && r.council.year - found.get(x.record).year <= LIFE && alike(person(x), person(e))).at(-1)?.record;
    const earlier = e.same ?? e.maybe;
    const known = earlier && found.get(earlier).year < r.council.year && `${e.same ? "The same man as" : "He may be the same man as"} in ${found.get(earlier).year}.`;
    e.text = [e.same && known, e.text, add, e.maybe && known].filter(Boolean).join(" ");
    for (const k of ["same", "maybe", "none"]) if (!e[k]) delete e[k];
    const next = out.findIndex((x) => found.get(x.record)?.year > r.council.year);
    out.splice(next < 0 ? out.length : next, 0, e);
  }
  return out;
}

/* The nearest cities with a page, and the councils that met in the city itself. */
const kilometres = (a, b) => {
  const rad = Math.PI / 180;
  return 12742 * Math.asin(Math.sqrt(Math.sin((a.lat - b.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((a.lon - b.lon) * rad / 2) ** 2));
};
function onward(id, city, home) {
  const met = councils.filter((c) => home && placeOf(c.id) === home).slice(0, 4);
  const near = cities.filter((c) => c !== id).map((c) => ({ c, ...read(`cities/${c}.json`) })).map((c) => ({ ...c, far: kilometres(city, c) })).sort((a, b) => a.far - b.far).slice(0, 3);
  return [
    ...met.map((c) => ({ text: c.where.startsWith(city.name.split(" ")[0]) ? `The council that met here in ${c.year}` : `The council of ${c.year}, which met nearby`, href: `./${c.id}.html` })),
    ...near.map((c) => ({ text: `${c.name}, ${c.far < 10 ? "close by" : `about ${Math.round(c.far / 10) * 10} km away`}`, href: `./city-${c.c}.html` })),
  ];
}

export function cityData(id) {
  const { places, also = [], skip = {}, entries: written = [], more = {}, gapNotes = {}, missing, ...words } = read(`cities/${id}.json`);
  const found = new Map(records.filter((r) => (places.includes(corrections.get(r.id)?.place ?? r.place) || also.includes(r.id)) && !skip[r.id]).map((r) => {
    const fixed = corrections.get(r.id) ?? {};
    return [r.id, { council: r.council.id, year: r.council.year, r: { ...r, ...fixed, stance: fixed.stance ?? r.stance }, person: fixed.person?.name ?? r.person.name, source: fixed.sources?.text ?? r.sources.text }];
  }));
  const entries = complete(id, written, more, found);
  for (const r of [...Object.keys(more), ...entries.flatMap((e) => [e.record, ...(e.with ?? [])])]) if (!found.has(r)) throw new Error(`${id}: ${r} is not a record of this city`);
  const made = entries.map(({ source, saint, with: others, at, ...e }) => {
    const { r: _, ...r } = found.get(e.record);
    /* The gazetteer numbers at the end of a source are about the place, which is the same for every entry. */
    const book = r.source.replace(/; Pleiades \d+.*$/, "");
    return { ...r, ...e, at: at ?? placeOf(r.council), source: source ? `${book}; ${source}` : book };
  });
  const gaps = made.flatMap((e, i) => {
    const last = made[i - 1]?.year;
    return i && e.year - last >= LONG ? [silence(words.name, last, e.year, gapNotes[`${last}-${e.year}`])] : [];
  });
  for (const key of Object.keys(gapNotes)) if (!gaps.some((g) => `${g.after}-${g.before}` === key)) throw new Error(`${id}: no gap ${key}`);
  const used = new Set(made.map((e) => e.at));
  const home = words.home ?? (where.places[id] ? id : null);
  return {
    ...words, home, links: words.links ?? onward(id, words, home),
    places: Object.fromEntries(Object.entries(where.places).filter(([p]) => used.has(p))),
    gaps, missing,
    men: made.filter((e) => !e.same && !e.maybe && !e.none).length,
    atLeast: made.some((e) => e.maybe),
    councils: new Set(made.map((e) => e.council)).size,
    entries: made.map(({ year, ...e }) => e),
  };
}

export const cityList = () => cities.map((id) => {
  const t = cityData(id);
  const years = t.entries.map((e) => councils.find((c) => c.id === e.council).year);
  return { id, name: t.name, modern: t.modern, men: t.men, atLeast: t.atLeast, councils: t.councils, from: years[0], to: years.at(-1) };
}).sort((a, b) => a.name.localeCompare(b.name));

const html = (script, title, description, attribute = "") => `<!doctype html>
<html lang="en" data-theme="dark"${attribute}>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" type="image/svg+xml" href="./src/brand/tab.svg" />
    <title>${title} · Oikoumene</title>
    <meta name="description" content="${description}" />
    <script>
      try { document.documentElement.dataset.theme = localStorage.getItem("theme") || "dark"; } catch {}
    </script>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/${script}.tsx"></script>
  </body>
</html>
`;

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  mkdirSync(new URL("site/cities", data), { recursive: true });
  for (const id of cities) writeFileSync(new URL(`site/cities/${id}.json`, data), `${JSON.stringify(cityData(id), null, 1)}\n`);
  const all = cityList();
  writeFileSync(new URL("site/cities.json", data), `${JSON.stringify(all, null, 1)}\n`);
  for (const t of all) {
    writeFileSync(new URL(`../city-${t.id}.html`, import.meta.url), html("city-main", t.name, `The bishops of ${t.name} in the council lists of the atlas, from ${t.from} to ${t.to}.`, ` data-city="${t.id}"`));
    console.log(t.id, t.men, t.councils);
  }
  writeFileSync(new URL("../cities.html", import.meta.url), html("cities-main", "Cities", "Cities of the Christian world, each with its bishops in the council lists of the atlas."));
}
