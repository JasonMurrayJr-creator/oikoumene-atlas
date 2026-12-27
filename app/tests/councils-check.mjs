/* Compares every council page with the page it replaced, in a real browser: each value of each record, the size of each
   colour group, each filter and region, and the search. The two may differ only where corrections.json says so.
   Nicaea has a check of its own. Run a preview server first, as for atlas-check.mjs. CHROME can name the browser to use.
   Name councils after the command to check only those: node tests/councils-check.mjs chalcedon-451 */
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const base = process.env.SITE_URL ?? "http://localhost:4173/";
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const { councils } = read("../data/site/councils.json");
const corrections = read("../data/attestations/corrections.json");
const editionChecks = read("../data/attestations/edition-checks.json");
const wanted = process.argv.slice(2);
const queue = councils.filter((c) => (wanted.length ? wanted.includes(c.id) : c.id !== "nicaea-325"));
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
/* Labels that were wrong on the first site, and what they say now. */
const relabelled = { "Present at the council restoring Photius": "Present at the council that confirmed Photius" };
const flat = (s) => String(s).replace(/\s+/g, " ").trim();
const problems = [];
let checks = 0;
let records = 0;

async function compare({ id, data }) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const expect = (ok, what) => { checks++; if (!ok) problems.push(`${id}: ${what}`); };
  const same = (what, a, b) => expect(JSON.stringify(a) === JSON.stringify(b), `${what}\n    old: ${JSON.stringify(a)}\n    new: ${JSON.stringify(b)}`);
  const config = read(`../data/councils/${id}.json`);
  const page = await context.newPage();
  page.on("pageerror", (e) => problems.push(`${id}: script error: ${e.message}`));
  await page.goto(`${base}${id}.html`);
  await page.locator(".panel h2").waitFor();
  const panel = async (record) => {
    await page.evaluate((r) => { location.hash = r; }, record);
    await page.waitForFunction((r) => document.querySelector(".panel dd")?.textContent.split(",")[0] === r, record);
    return flat(await page.locator(".panel").evaluate((el) => el.textContent));
  };

  if (id === "dadisho-424") {
    /* This page had a form of its own, so it is compared with the file it was drawn from. */
    const { features } = read(`../../data/uncorrected/${data}`);
    for (const { properties: p } of features) {
      const text = await panel(p.id);
      for (const [key, value] of Object.entries(p)) {
        if (["place_id", "record_type"].includes(key)) continue;
        for (const v of [value].flat()) if (typeof v === "string" && v && v !== "—") expect(text.includes(flat(v).replace(" - ", ", ")) || text.includes(flat(v)), `${p.id} ${key} is missing: ${v}`);
      }
    }
    records += features.length;
    await context.close();
    return;
  }

  const old = await context.newPage();
  await old.goto(new URL(`../../archive/first-site/${id}.html`, import.meta.url).href, { waitUntil: "domcontentloaded" });
  const file = read(`../../data/uncorrected/${data}`).features.map((f) => f.properties);
  await old.evaluate(([rows, all, compared]) => {
    /* Records added to the file since the old page was made. */
    for (const p of all) if (p.party && !SEES.some((x) => x.id === p.id)) SEES.push({
      id: p.id, bishop_en: p.name_english, bishop_orig: p.name_original, rank: p.rank, status: p.council_role, contested: p.contested_or_dual_claim, see: p.see, variants: p.see_variants,
      prov: p.province_or_country, diocese: p.region, region: p.region_macro, lang: p.primary_language, locality: p.modern_locality, country: p.modern_country, lat: p.latitude, lon: p.longitude,
      pid: p.pleiades_id, batlas: p.barrington_ref, tier: p.confidence_tier.match(/Tier (.)/)[1], sources: p.sources, notes: p.notes, party: p.party, partyCert: p.party_certainty, partyNote: p.party_basis, eusebian: p.party === "later",
    });
    for (const { record, set } of rows) {
      const s = SEES.find((x) => x.id === record);
      if (!s) continue;
      const { see = {}, location: at = {}, person = {}, dispute = {} } = set;
      const next = {
        see: see.name, variants: see.variants, prov: see.province, diocese: see.region, bishop_en: person.name, rank: set.rank, ghc: set.list?.number, notes: set.notes, sources: set.sources?.text, contested: dispute.note,
        locality: at.modern_locality, country: at.modern_country, lat: at.lat, lon: at.lon, pid: at.pleiades_id, batlas: at.barrington_ref, tier: at.tier,
      };
      for (const [key, value] of Object.entries(next)) if (value !== undefined) s[key] = value ?? (key === "lat" || key === "lon" ? null : "");
    }
    if (compared) for (const s of SEES) s.sources = s.sources.replace("not yet checked against the edition", "compared with the edition in December 2026");
  }, [corrections, file, data.replace("_sees.geojson", ".json") in editionChecks]);
  const sees = await old.evaluate(() => SEES.map((s) => ({
    ...s,
    partyLabel: PARTY_LABELS[s.party] || "Not assigned",
    partyText: s.partyNote.replace(/^(Documented|Group-level|Probable): (.)/, (m, a, b) => b.toUpperCase()),
    coordinates: s.lat === null ? "None given" : `${s.lat.toFixed(4)}°N, ${Math.abs(s.lon).toFixed(4)}°${s.lon >= 0 ? "E" : "W"}`,
  })));
  records += sees.length;
  same("number of records", sees.length, await page.locator(".count").textContent().then((t) => parseInt(t)));

  /* 1. Every value the old panel shows is in the new one. */
  const badge = config.badges[0]?.text;
  for (const s of sees) {
    const text = await panel(s.id);
    for (const key of ["see", "bishop_en", "bishop_orig", "rank", "status", "contested", "prov", "diocese", "ghc", "lang", "locality", "country", "coordinates", "pid", "batlas", "variants", "notes", "partyLabel", "partyCert", "partyText", "sources"]) {
      if (!s[key] || s[key] === "—") continue; // The old page prints a dash for a name in another script that is not known.
      const value = flat(relabelled[s[key]] ?? s[key]);
      expect(text.includes(value) || (key === "partyLabel" && text.includes(value.replace("St ", "St. "))), `${s.id} ${key} is missing from the new panel: ${s[key]}`);
    }
    if (badge) expect(text.includes(`${badge}.`) === s.eusebian, `${s.id}: ${badge}`);
  }

  /* 2. The colour groups have the same sizes. The colours themselves are new. */
  for (const { id: mode } of config.colorings) {
    const before = await old.evaluate((m) => {
      state.showParty = m === "party";
      state.colorMode = { area: "diocese", standing: "faction" }[m] ?? m;
      const count = {};
      for (const s of SEES) { const k = m === "area" ? s.diocese : m === "party" ? s.party : seeColor(s); count[k] = (count[k] ?? 0) + 1; }
      return Object.values(count).sort((a, b) => a - b);
    }, mode);
    await page.selectOption("#coloring", mode);
    same(`colours by ${mode}`, before, (await page.locator(".legend li span").allTextContents()).map(Number).sort((a, b) => a - b));
  }

  /* 3. Each filter and each region leave the same records. */
  await page.getByRole("button", { name: "Show as a list" }).click();
  const quick = await old.evaluate(() => [...document.querySelectorAll("[data-quick]")].map((b) => b.dataset.quick));
  const list = () => page.locator(".roll tbody tr").evaluateAll((rows) => rows.map((r) => [1, 2, 3].map((c) => r.cells[c].textContent).join("")).sort());
  const left = (region, q) => old.evaluate(([r, k]) => { state.diocese = r; state.quick = k; return SEES.filter(matchesFilters).map((s) => s.bishop_en + s.rank + s.prov).sort(); }, [region, q]);
  for (const q of quick) {
    const at = config.filters.findIndex((f) => f.id === q);
    const before = await left("ALL", q);
    if (at < 0 && q !== "all") { expect(before.length === 0, `the filter ${q} is gone, and it held ${before.length} records`); continue; }
    await page.locator(".pick button").nth(at + 1).click();
    same(`filter ${q}`, before, await list());
  }
  await page.locator(".pick button").first().click();
  for (const region of new Set(sees.map((s) => s.diocese).filter(Boolean))) {
    await page.selectOption("#region", region);
    same(`region ${region}`, await left(region, "all"), await list());
  }
  await page.selectOption("#region", "");

  /* 4. Every see and bishop can be found by searching. The box lists nine at most. */
  for (const word of new Set(sees.flatMap((s) => [s.see, s.bishop_en]))) {
    if (!word) continue;
    await page.fill("#search", word);
    const hits = (await page.locator(".find li button").allTextContents()).map(flat);
    expect(hits.length === 9 || sees.filter((s) => s.see === word || s.bishop_en === word).every((s) => hits.some((h) => h.includes(flat(s.see)))), `search for ${word} finds ${JSON.stringify(hits)}`);
  }
  await context.close();
}

await Promise.all([0, 1].map(async () => {
  for (let c = queue.shift(); c; c = queue.shift()) {
    const before = problems.length;
    await compare(c).catch((e) => problems.push(`${c.id}: ${e.message.split("\n")[0]}`));
    console.log(`${c.id}: ${problems.length === before ? "same" : `${problems.length - before} problems`}`);
  }
}));
await browser.close();
console.log(`${records} records, ${checks} checks, ${problems.length} problems.`);
for (const p of problems) console.log(`- ${p}`);
if (problems.length) process.exitCode = 1;
