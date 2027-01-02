/* Joins the words in data/cities with the council records, and writes what each city's page loads to data/site/cities, the list of all the cities, and the small HTML page of each.
   Run "node scripts/make_city_data.mjs" after a change in a city, a council or the corrections. npm test fails if a file is out of date. */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";

const data = new URL("../data/", import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, data), "utf8"));
const { councils } = read("site/councils.json");
const where = read("city-places.json");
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

export function cityData(id) {
  const { places, also, skip = {}, entries, gapNotes = {}, missing, ...words } = read(`cities/${id}.json`);
  const found = new Map(records.filter((r) => (places.includes(corrections.get(r.id)?.place ?? r.place) || also.includes(r.id)) && !skip[r.id]).map((r) => {
    const fixed = corrections.get(r.id) ?? {};
    return [r.id, { council: r.council.id, year: r.council.year, person: fixed.person?.name ?? r.person.name, source: fixed.sources?.text ?? r.sources.text }];
  }));
  const told = new Set(entries.flatMap((e) => [e.record, ...(e.with ?? [])]));
  const untold = [...found.keys()].filter((r) => !told.has(r));
  if (untold.length) throw new Error(`${id}: no words yet for ${untold.join(", ")}`);
  for (const r of told) if (!found.has(r)) throw new Error(`${id}: ${r} is not a record of this city`);
  const made = entries.map(({ source, saint, with: others, at, ...e }) => {
    const r = found.get(e.record);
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
  return {
    ...words, home: words.home ?? (where.places[id] ? id : null),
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
