/* Builds data/site/method.json for the page on method and sources: the works cited, the corrected records and the counts.
   Run "node scripts/make_method_data.mjs" after a change in the sources, the claims or the corrections. npm test fails if it is out of date. */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const data = new URL("../data/", import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, data), "utf8"));

export function methodData() {
  const files = readdirSync(data, { recursive: true }).map((f) => f.replaceAll("\\", "/")).sort();
  const claims = files.filter((f) => f.endsWith("claims.json")).flatMap(read);
  const corrections = read("attestations/corrections.json");
  const sources = new Map(files.filter((f) => f.endsWith("sources.json")).flatMap(read).map((s) => [s.id, s]));

  const evidence = claims.flatMap((c) => c.evidence);
  const count = (list, key) => list.reduce((n, x) => ({ ...n, [x[key]]: (n[x[key]] ?? 0) + 1 }), {});
  const cited = new Set([...evidence.flatMap((e) => [e.source, ...(e.via ? [e.via.source] : [])]), ...corrections.map((c) => c.source)]);
  /* A work can stand under two ids where two studies use it. It is listed once. */
  const works = new Map([...cited].map((id) => sources.get(id)).map((s) => [s.citation, { kind: s.kind, citation: s.citation }]));

  const councilOf = new Map(files.filter((f) => f.startsWith("attestations/councils/")).flatMap((f) => { const d = read(f); return d.records.map((r) => [r.id, { file: d.source_file, record: r }]); }));
  const councils = read("site/councils.json").councils;
  return {
    claims: { total: claims.length, status: count(claims, "status"), assessment: count(claims, "assessment") },
    evidence: { total: evidence.length, access: count(evidence, "access") },
    works: [...works.values()].sort((a, b) => a.citation.localeCompare(b.citation, "en")),
    lists: councils.map((c) => ({ id: c.id, name: c.name, year: c.year, basis: read(`councils/${c.id}.json`).basis })),
    corrections: corrections.map((c) => {
      const { file, record } = councilOf.get(c.record);
      return {
        record: c.record, council: councils.find((x) => x.data === file).id, why: c.why, source: `${sources.get(c.source).short}, ${c.locator}`,
        person: c.set.person?.name ?? record.person.name, see: c.set.see?.name ?? record.see.name,
      };
    }),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const made = methodData();
  writeFileSync(new URL("site/method.json", data), `${JSON.stringify(made, null, 1)}\n`);
  console.log(made.claims, made.evidence, `${made.works.length} works, ${made.corrections.length} corrections`);
}
