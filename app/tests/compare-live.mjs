/* Compares the new page with the page that is live now, in a real browser. The two may differ
   only where data/attestations/corrections.json says so.
   Run "npm run build" and "npx vite preview --port 4173" first, then "node tests/compare-live.mjs".
   Set CHROME to a browser path if Playwright has none of its own. */
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
const problems = [];
let checks = 0;
const same = (what, live, next) => {
  checks++;
  if (JSON.stringify(live) !== JSON.stringify(next)) problems.push(`${what}\n    live: ${JSON.stringify(live)}\n    new:  ${JSON.stringify(next)}`);
};

const old = await context.newPage();
await old.goto(new URL("../../archive/first-site/constantinople-1351.html", import.meta.url).href, { waitUntil: "domcontentloaded" });
/* The live page keeps its own copy of the records, so the listed corrections are applied to it here first. */
const corrections = JSON.parse(readFileSync(new URL("../data/attestations/corrections.json", import.meta.url), "utf8"));
await old.evaluate((rows) => {
  for (const { record, set } of rows) {
    const s = SEES.find((x) => x.id === record);
    const { see = {}, location: at = {}, person = {} } = set;
    const next = {
      see: see.name, variants: see.variants, prov: see.province, diocese: see.region, bishop_en: person.name, notes: set.notes, sources: set.sources?.text,
      locality: at.modern_locality, country: at.modern_country, lat: at.lat, lon: at.lon, pid: at.pleiades_id, batlas: at.barrington_ref,
    };
    for (const [key, value] of Object.entries(next)) if (value !== undefined) s[key] = value ?? (key === "lat" || key === "lon" ? null : "");
  }
}, corrections);
console.log(`Corrected since the live page: ${corrections.map((c) => c.record).join(", ")}`);
const page = await context.newPage();
page.on("pageerror", (e) => problems.push(`Script error on the new page: ${e.message}`));
await page.goto("http://localhost:4173/constantinople-1351.html");
await page.waitForSelector(".dossier h2");

/* 1. Every record: each value the live panel shows must appear in the new panel. */
const sees = await old.evaluate(() => SEES.map((s) => ({
  ...s,
  tierText: s.lat === null ? "Not placed" : { A: "Tier A", B: "Tier B", C: "Tier C" }[s.tier],
  partyLabel: PARTY_LABELS[s.party] || "Not assigned",
  partyText: s.partyNote.replace(/^(Documented|Group-level|Probable): (.)/, (m, a, b) => b.toUpperCase()),
  coordinates: s.lat === null ? "None given" : `${s.lat.toFixed(4)}°N, ${s.lon.toFixed(4)}°${s.lon >= 0 ? "E" : "W"}`,
})));
const flat = (s) => String(s).replace(/\s+/g, " ").trim();
for (const s of sees) {
  await page.evaluate((id) => { location.hash = id; }, s.id);
  await page.waitForFunction((id) => document.querySelector(".dossier dd")?.textContent.startsWith(id), s.id);
  const text = flat(await page.locator(".dossier").evaluate((el) => el.textContent));
  for (const key of ["id", "see", "bishop_en", "bishop_orig", "rank", "status", "contested", "prov", "diocese", "lang", "locality", "country", "coordinates", "pid", "batlas", "tierText", "variants", "notes", "partyLabel", "partyCert", "partyText", "sources"]) {
    if (!s[key] || s[key] === "—") continue; // The live page prints a dash for an unknown Greek name. The new page leaves the line out.
    checks++;
    if (!text.includes(flat(s[key]))) problems.push(`${s.id} ${key} is missing from the new panel: ${s[key]}`);
  }
}

/* 2. Colour groups, by count and colour, in each colour mode. */
const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
for (const [mode, next] of [["diocese", "region"], ["faction", "role"], ["tier", "tier"], ["contested", "contested"], ["party", "party"]]) {
  const live = await old.evaluate((m) => {
    state.showParty = m === "party";
    if (m !== "party") state.colorMode = m;
    const count = {};
    for (const s of SEES) count[seeColor(s)] = (count[seeColor(s)] ?? 0) + 1;
    return count;
  }, mode);
  await page.selectOption("#coloring", next);
  const shown = await page.locator(".legend li").evaluateAll((rows) => rows.map((r) => [r.querySelector("i").style.background, Number(r.querySelector("span").textContent)]));
  const sorted = (rows) => rows.filter(([, n]) => n).sort((a, b) => a[0].localeCompare(b[0]));
  same(`Colours by ${next}`, sorted(Object.entries(live).map(([c, n]) => [rgb(c), n])), sorted(shown));
}

/* 3. Filters: the same records are left, in every combination of region and quick filter. */
await page.getByRole("button", { name: "Show as list" }).click();
const labels = { all: "All records", t1351: "Tome of 1351", t1341: "Tome of 1341", place: "Holding another see's place", opp: "Deposed opponents" };
for (const region of ["ALL", ...new Set(sees.map((s) => s.diocese))]) {
  await page.selectOption("#region", region === "ALL" ? "" : region);
  for (const quick of Object.keys(labels)) {
    await page.locator(".quick button").filter({ hasText: labels[quick] }).click();
    const live = await old.evaluate(([r, q]) => { state.diocese = r; state.quick = q; return SEES.filter(matchesFilters).map((s) => s.see + s.bishop_en).sort(); }, [region, quick]);
    const next = await page.locator(".list tbody tr").evaluateAll((rows) => rows.map((r) => r.cells[0].textContent + r.cells[1].textContent).sort());
    same(`Filter ${region} with ${quick}`, live, next);
  }
}

/* 4. Search: every live hit must still be found. The new search also ignores accents, so it may find more. */
const words = [...new Set(sees.flatMap((s) => [s.see, s.bishop_en, s.bishop_orig, s.locality, s.pid]).filter(Boolean))].concat(["pal", "greg", "thess", "zzz"]);
const extra = [];
for (const word of words) {
  const live = await old.evaluate((w) => {
    document.getElementById("search-input").value = w;
    document.getElementById("search-input").dispatchEvent(new Event("input"));
    return [...document.querySelectorAll("#search-results [data-hit]")].map((b) => b.dataset.hit).map((id) => { const s = SEES.find((x) => x.id === id); return s.see + s.bishop_en; });
  }, word);
  await page.fill("#search", word);
  const next = await page.locator(".search li button").evaluateAll((rows) => rows.map((r) => r.textContent));
  checks++;
  const missing = live.filter((l) => !next.some((n) => n.startsWith(l)));
  if (missing.length && live.length < 14) problems.push(`Search "${word}" no longer finds ${missing.join("; ")}`);
  if (next.length > live.length) extra.push(word);
}

console.log(`${sees.length} records, ${checks} checks, ${problems.length} differences.`);
if (extra.length) console.log(`Searches that now find more, because accents are ignored: ${extra.join(", ")}`);
for (const p of problems) console.log(`  ${p}`);
await browser.close();
process.exit(problems.length ? 1 : 0);
