/* Builds data/site/councils.json, points.json and sides.json for the home page and the strip of councils.
   The words come from the first home page (archive/first-site/index.html), and data/site/wording.json replaces those that have
   been corrected since. The points and the counts come from the converted council files.
   Run "node scripts/make_home_data.mjs" again after a council file or its corrections change. */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";

const at = (path) => new URL(path, import.meta.url);
const read = (path) => readFileSync(at(path), "utf8");
const window = {};
new Function("window", read("../../archive/first-site/assets/atlas-data.js") + read("../../archive/first-site/assets/atlas-data-2.js"))(window);
const page = read("../../archive/first-site/index.html");
const script = page.slice(page.indexOf("var COUNCILS = ["), page.indexOf("var TOTAL"));
const { ALLC, LATER, RECV, COLLS } = new Function("A", `${script}; return { ALLC, LATER, RECV, COLLS };`)({ ...window.ATLAS });

const wording = JSON.parse(read("../data/site/wording.json"));
const names = { amp: "&", ndash: "–", rsquo: "’", lsquo: "‘", eacute: "é" };
const plain = (s) => s && s.replace(/<[^>]+>/g, "").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&(\w+);/g, (_, n) => names[n] ?? _).replace(/'/g, "’");
const corrections = new Map(JSON.parse(read("../data/attestations/corrections.json")).map((c) => [c.record, c.set.location ?? {}]));
/* How many names each list has that could not be placed and so have no record. */
const left = new Map();
const files = new Map(readdirSync(at("../data/attestations/councils")).map((f) => {
  const d = JSON.parse(read(`../data/attestations/councils/${f}`));
  left.set(d.source_file, Object.entries(d.header.metadata ?? {}).filter(([k]) => k.startsWith("unmapped_")).reduce((n, [, list]) => n + list.length, 0));
  return [d.source_file, d.records.map((r) => ({ ...r.location, ...corrections.get(r.id), role: r.council_role, party: r.stance?.party }))];
}));
const degrees = ({ proj: p }, [x, y]) => [x / (p.c * p.s) + p.lon0, p.lat1 - y / p.s].map((n) => +n.toFixed(2));

/* One letter for each point, in the same order. Ephesus: c with Cyril or the pope, j with John of Antioch, b went over to Cyril.
   Chalcedon: n would not sign the letter of Leo, a absent, s everyone else. */
const sideOf = {
  "ephesus-431": (r) => ({ cyril: "c", rome: "c", orient: "j", became: "b" })[r.party],
  "chalcedon-451": (r) => (r.role.startsWith("Refused") ? "n" : r.role.startsWith("Absent") ? "a" : "s"),
};
const sides = {};
const points = {};
const all = [...ALLC, ...LATER].map((c) => {
  const id = c.href.replace(".html", "");
  const records = files.get(c.geo.replace("data/", ""));
  points[id] = records.filter((r) => r.lat !== null).map((r) => [+r.lon.toFixed(2), +r.lat.toFixed(2)]);
  if (sideOf[id]) sides[id] = records.filter((r) => r.lat !== null).map(sideOf[id]).join("");
  const main = ALLC.indexOf(c);
  return {
    id, year: c.year, name: plain(c.title.join("")), where: plain(c.where), text: plain(c.text), count: records.length, placed: points[id].length, unplaced: left.get(c.geo.replace("data/", "")),
    host: main < 0 ? degrees(window.ATLAS2, window.ATLAS2.seats[c.href]) : degrees(window.ATLAS, window.ATLAS.seats[main]),
    receivedLabel: c.rlbl ?? "Received by", received: c.recv ?? RECV[c.year], note: plain(c.note) ?? null, data: c.geo.replace("data/", ""), ...wording.councils[id],
  };
});
/* Councils that were never on the first site. Their words are in data/site/added-councils.json, and "group" says which heading of the home page they stand under. */
const added = JSON.parse(read("../data/site/added-councils.json"));
for (const { group, ...c } of added) {
  const records = files.get(c.data);
  points[c.id] = records.filter((r) => r.lat !== null).map((r) => [+r.lon.toFixed(2), +r.lat.toFixed(2)]);
  all.push({ ...c, count: records.length, placed: points[c.id].length, unplaced: left.get(c.data) });
}
all.sort((a, b) => a.year - b.year);

const idOf = (key) => (typeof key === "number" ? all.find((c) => c.year === key && ALLC.some((o) => o.year === key)).id : key.replace(".html", ""));
const collections = COLLS.map((c) => ({
  id: c.id, title: plain(c.title), text: plain(c.text), note: plain(c.fn) ?? null,
  groups: c.groups ? c.groups.map((g) => ({ title: plain(g.h), councils: g.items.map(idOf) })) : [{ title: null, councils: c.years.map(idOf) }],
  ...wording.collections[c.id],
}));
const headings = { early: ["latin-byzantine", 0], byzantine: ["latin-byzantine", 1], latin: ["latin-byzantine", 2], oriental: ["oriental", 0], east: ["east", 0] };
const yearOf = (id) => all.find((c) => c.id === id).year;
for (const { id, group } of added) {
  const [collection, n] = headings[group];
  collections.find((c) => c.id === collection).groups[n].councils.push(id);
}
for (const c of collections) for (const g of c.groups) g.councils.sort((a, b) => yearOf(a) - yearOf(b));
const tiers = { A: 0, B: 0, C: 0 };
for (const rows of files.values()) for (const r of rows) tiers[r.tier]++;

mkdirSync(at("../data/site"), { recursive: true });
const rows = (list) => `[\n${list.map((x) => `  ${JSON.stringify(x)}`).join(",\n")}\n]`;
writeFileSync(at("../data/site/councils.json"), `{\n"tiers": ${JSON.stringify(tiers)},\n"councils": ${rows(all)},\n"collections": ${rows(collections)}\n}\n`);
writeFileSync(at("../data/site/points.json"), `{\n${Object.entries(points).map(([k, v]) => `  "${k}": ${JSON.stringify(v)}`).join(",\n")}\n}\n`);
writeFileSync(at("../data/site/sides.json"), `${JSON.stringify(sides, null, 2)}\n`);
console.log(all.length, tiers, all.reduce((n, c) => n + c.count, 0));
for (const c of [...ALLC, ...LATER]) { const n = files.get(c.geo.replace("data/", "")).length; if (n !== c.n) console.log(`The present home page says ${c.n} for ${c.href}; the file has ${n}`); }
