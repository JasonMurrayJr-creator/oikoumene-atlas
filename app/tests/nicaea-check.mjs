/* Compares the rebuilt Nicaea page with the old one in a real browser: every value in every record,
   the size of every colour group, every filter in every civil diocese, and the search.
   It then opens the home page and the Nicaea page on a desktop and a phone.
   Run a preview server first, as for atlas-check.mjs. CHROME can name the browser to use. */
import { chromium } from "playwright";

const base = process.env.SITE_URL ?? "http://localhost:4173/";
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
const problems = [];
let checks = 0;
const expect = (ok, what) => { checks++; if (!ok) problems.push(what); };
const same = (what, old, next) => expect(JSON.stringify(old) === JSON.stringify(next), `${what}\n    old: ${JSON.stringify(old)}\n    new: ${JSON.stringify(next)}`);

const old = await context.newPage();
await old.goto(new URL("../../archive/first-site/nicaea-325.html", import.meta.url).href, { waitUntil: "domcontentloaded" });
const page = await context.newPage();
page.on("pageerror", (e) => problems.push(`Script error: ${e.message}`));
await page.goto(`${base}nicaea-325.html`);
await page.locator(".panel h2").waitFor();

/* 1. Every value the old panel shows is in the new panel. */
const flat = (s) => String(s).replace(/\s+/g, " ").trim();
const sees = await old.evaluate(() => SEES);
for (const s of sees) {
  await page.evaluate((id) => { location.hash = id; }, s.id);
  await page.waitForFunction((id) => document.querySelector(".panel dd")?.textContent.startsWith(id), s.id);
  const text = flat(await page.locator(".panel").textContent());
  /* The old page printed Corduba as "-4.7792°W", which says west twice. */
  s.coordinates = `${s.lat.toFixed(4)}°N, ${Math.abs(s.lon).toFixed(4)}°${s.lon >= 0 ? "E" : "W"}`;
  for (const key of ["id", "ghc", "honig", "see", "bishop_en", "bishop_orig", "rank", "status", "contested", "prov", "diocese", "lang", "locality", "country", "coordinates", "pid", "batlas", "variants", "notes", "sources"]) {
    if (s[key]) expect(text.includes(flat(s[key])), `${s.id} ${key} is missing from the new panel: ${s[key]}`);
  }
  expect(text.includes("counted in the party of Eusebius") === s.eusebian, `${s.id}: party of Eusebius`);
}
same("Number of records", sees.length, 206);

/* 2. The colour groups have the same sizes. The colours themselves are new. */
for (const [mode, next] of [["diocese", "diocese"], ["faction", "standing"], ["tier", "tier"], ["contested", "contested"]]) {
  const before = await old.evaluate((m) => {
    state.colorMode = m;
    const count = {};
    for (const s of SEES) count[seeColor(s)] = (count[seeColor(s)] ?? 0) + 1;
    return Object.values(count).sort((a, b) => a - b);
  }, mode);
  await page.selectOption("#coloring", next);
  const after = await page.locator(".legend li span").allTextContents();
  same(`Colours by ${next}`, before, after.map(Number).filter(Boolean).sort((a, b) => a - b));
}

/* 3. The same records are left by every filter in every civil diocese. */
await page.getByRole("button", { name: "Show as a list" }).click();
const filters = ["all", "eusebian", "melitian", "contested", "extra", "chorepiscopi"];
for (const region of ["ALL", ...new Set(sees.map((s) => s.diocese))]) {
  await page.selectOption("#region", region === "ALL" ? "" : region);
  for (const [i, quick] of filters.entries()) {
    await page.locator(".pick button").nth(i).click();
    const before = await old.evaluate(([r, q]) => { state.diocese = r; state.quick = q; return SEES.filter(matchesFilters).map((s) => s.bishop_en + s.rank + s.prov).sort(); }, [region, quick]);
    const after = await page.locator(".roll tbody tr").evaluateAll((rows) => rows.map((r) => [1, 2, 3].map((c) => r.cells[c].textContent).join("")).sort());
    same(`Filter ${region} with ${quick}`, before, after);
  }
}

/* 4. Every see and bishop can be found by searching. The box lists nine at most. */
const found = page.locator(".find li button");
for (const word of new Set(sees.flatMap((s) => [s.see, s.bishop_en]))) {
  await page.fill("#search", word);
  const wanted = sees.filter((s) => s.see === word || s.bishop_en === word);
  const hits = (await found.allTextContents()).map(flat);
  expect(hits.length === 9 || wanted.every((s) => hits.some((h) => h.includes(flat(s.see)))), `Search for ${word} finds ${JSON.stringify(hits)}`);
  expect(hits.length > 0, `Search for ${word} finds nothing`);
}

/* 5. Both pages at two sizes and in both colours: no script errors, nothing wider than the screen, working links. */
await Promise.all([["desktop", 1440, 900, "dark"], ["phone", 390, 844, "light"]].map(async ([name, width, height, theme]) => {
  const own = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce", hasTouch: width < 860 });
  await own.addInitScript((t) => { if (location.protocol !== "about:") localStorage.setItem("theme", t); }, theme);
  const p = await own.newPage();
  p.on("pageerror", (e) => problems.push(`${name}: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error") problems.push(`${name}: ${m.text()}`); });
  const fitsScreen = async (what) => expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: ${what} is wider than the screen`);
  await p.goto(base);
  await p.locator(".lit").waitFor();
  await fitsScreen("the home page");
  /* The scrolling opening: each part of the scroll brings up its own words, and scrolling back undoes it. */
  /* The wait is long because this browser draws without a graphics card, which can take seconds for one picture. */
  const beats = [[0, "Every name"], [0.36, "Constantine"], [0.65, "206 sees"], [0.98, "St. Athanasius"], [1.33, "Theodosius"], [1.69, "Nestorius"], [2.05, "two natures"], [2.41, "St. Maximus"], [2.77, "icons"], [3.13, "St. Gregory Palamas"], [3.46, "Every light"], [0, "Every name"]];
  for (const [at, words] of beats) {
    await p.evaluate((t) => { const j = document.querySelector(".journey"); scrollTo({ top: (t / 3.46) * (j.offsetHeight - innerHeight), behavior: "instant" }); }, at);
    await p.locator(".title-beat.on, .sheet.on, .closing-beat.on").filter({ hasText: words }).waitFor({ timeout: 20000 }).catch(() => problems.push(`${name}: the opening does not show “${words}”`));
    expect(await p.locator(".title-beat.on, .sheet.on, .closing-beat.on").count() === 1, `${name}: one card at a time in the opening`);
  }
  same(`${name}: councils on the home page`, await p.locator(".card").count(), 36);
  const inside = await p.locator("a[href^='./'], .card > a, .council-strip a").evaluateAll((all) => [...new Set(all.map((a) => a.href.split("#")[0]).filter((h) => h.startsWith(location.origin)))]);
  for (const href of inside) expect((await p.request.get(href)).ok(), `${name}: ${href} does not open`);
  /* Pressed by position, as a finger does it: on a phone the marks stand very close together. */
  const press = async (council) => {
    const mark = p.getByRole("button", { name: council, exact: true });
    await mark.scrollIntoViewIfNeeded();
    const b = await mark.boundingBox();
    await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  };
  await press("Synod of Babai, 497");
  expect((await p.locator(".now-showing").innerText()).includes("Synod of Babai"), `${name}: a mark on the line brings up its council`);
  await press("First Council of Nicaea, 325");
  await p.getByRole("link", { name: "Open this council" }).click();
  await p.locator(".sees g").first().waitFor();
  expect(p.url().includes("nicaea-325.html"), `${name}: the home page leads to Nicaea`);
  expect(await p.getByTestId("atlas-map").count() === 1, `${name}: Nicaea has the live map, not the plain picture that stands in for it`);
  await fitsScreen("the Nicaea page");
  same(`${name}: the theme carries over`, await p.evaluate(() => document.documentElement.dataset.theme), theme);
  await p.goto("about:blank");
  await p.goto(`${base}nicaea-325.html#NIC-001`);
  await p.locator(".see-record h2").waitFor();
  expect(await p.locator(".chosen").count() === 1, `${name}: a link to one record opens it on the map`);
  await own.close();
}));

await browser.close();
console.log(`${sees.length} records, ${checks} checks, ${problems.length} problems.`);
for (const p of problems) console.log(`- ${p}`);
if (problems.length) process.exitCode = 1;
