/* The sixteen steps of the charter's acceptance test (section 45), walked in one sitting in a real browser,
   then the links and the way back. Needs the preview server, like atlas-check.mjs. */
import { chromium } from "playwright";

const url = process.env.ATLAS_URL ?? "http://localhost:4173/atlas.html";
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
let failures = 0;
let step = 0;
const note = (what, ok, seen = "") => { if (!ok) failures++; console.log(ok ? "yes" : "NO ", what, seen && `(${seen})`); };
const test = (what, ok, seen) => note(`${++step}. ${what}`, ok, seen);

for (const [size, width, height] of [["desktop", 1440, 900], ["phone", 390, 844]]) {
  console.log(`\n${size}`);
  step = 0;
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  page.on("pageerror", (e) => note(`no error on the page: ${e.message}`, false));
  const small = width <= 860;
  const panel = page.locator(".panel");
  const heading = () => panel.locator("h2").first().innerText();
  const range = page.getByRole("slider", { name: "Year" });
  const settle = () => page.waitForTimeout(500);
  const close = async () => { if (await panel.count()) await page.getByRole("button", { name: "Close details" }).click(); };
  const layers = async () => { if (small) await page.getByRole("button", { name: "Layers" }).click(); };
  await page.goto(url);
  await page.locator(".face.self").waitFor();

  await page.getByRole("searchbox").fill("palamas");
  const first = page.locator(".find li button").first();
  test("Search for Gregory Palamas", /^St\. Gregory Palamas/.test(await first.innerText()));
  await first.click();
  test("Retrieve his canonical person record", (await heading()) === "St. Gregory Palamas");
  test("Open his dossier", (await panel.locator("section").count()) > 6, `${await panel.locator("section").count()} sections`);
  const chapter = panel.locator(".life details", { hasText: "A year among the Turks" });
  await chapter.locator("summary").click();
  const told = /Ismail/.test(await chapter.innerText()) && /Russell 2020, pp\. 157-158/.test(await chapter.innerText()) && (await panel.locator(".life details").count()) === 12;
  test("Inspect his biography", told && /Constantinople/.test(await panel.locator(".stays-list").first().innerText()) && /year of death is disputed/.test(await panel.innerText()));
  const stay = panel.locator(".stays-list").first().locator("li").first();
  await stay.locator("summary").click();
  await stay.getByRole("button", { name: "Show this time on the map" }).click();
  await close();
  await page.getByRole("button", { name: "Next event" }).click();
  test("Navigate his chronology", /father dies/i.test(await page.locator(".chapter").innerText()), await page.locator(".moment b").innerText());
  await range.fill("1351.95");
  test("View relevant historical locations", (await page.locator(".journey circle").count()) > 8, `${await page.locator(".journey circle").count()} stops`);
  await page.getByRole("searchbox").fill("great lavra");
  await page.keyboard.press("Enter");
  test("Inspect relevant institutions", (await heading()) === "Great Lavra" && /963/.test(await panel.innerText()) && (await page.locator(".house.picked").count()) === 1);
  await panel.locator(".links summary", { hasText: "Gregory Palamas" }).first().click();
  await panel.getByRole("button", { name: "Go to St. Gregory Palamas" }).click();
  const shown = await panel.locator(".links summary").count();
  test("View documented relationships", shown > 40, `${shown} listed`);
  await close();
  const before = await page.locator(".ties path").count();
  await layers();
  await page.getByRole("switch", { name: "Allies" }).uncheck();
  const after = await page.locator(".ties path").count();
  await layers();
  test("Filter relationships by type", after < before && (await page.locator(".ties .ally").count()) === 0, `${before} lines, then ${after}`);
  await page.locator(".mark[aria-label*='Constantinople, 1351']").click();
  await settle();
  test("Select an event", (await heading()) === "Council of Constantinople, 1351");
  test("Inspect its historical information", /28 May to 15 August 1351/.test(await panel.innerText()) && /Signed/.test(await panel.innerText()));
  await page.getByRole("searchbox").fill("akindynos");
  await page.locator(".find li button", { hasText: "Gregory Akindynos" }).first().click();
  const link = panel.locator(".links li", { hasText: "Gregory Palamas" }).first();
  await link.locator("summary").click();
  await link.locator(".cite").first().click();
  test("Inspect the sources supporting a relationship", /Liverpool/.test(await link.innerText()), (await link.locator(".proof").innerText()).trim());
  await close();
  const cast = async (year) => { await range.fill(String(year)); await settle(); return { faces: await page.locator(".face").allInnerTexts(), at: await page.locator(".chapter h2").innerText(), lines: await page.locator(".ties path").count() }; };
  const [early, late] = [await cast(1321), await cast(1343.9)];
  test("Change the historical period", early.at === "Vatopedi" && late.at === "Blachernai palace", `${early.at}, then ${late.at}`);
  test("Observe corresponding map and network changes", early.faces.join() !== late.faces.join() && early.lines !== late.lines, `${early.faces.length} people and ${early.lines} lines, then ${late.faces.length} and ${late.lines}`);

  /* A context to come back to: Palamas in 1343, allies hidden, the map moved. */
  await page.getByRole("searchbox").fill("gregory palamas");
  await page.keyboard.press("Enter");
  if (!small) await page.getByRole("button", { name: "Zoom in" }).click();
  await settle();
  const state = async () => ({ year: await range.inputValue(), title: (await panel.count()) ? await heading() : "", allies: await page.locator(".ties .ally").count(), spot: await page.locator(".face.self").evaluate((e) => e.style.transform.replace(/\.\d+/g, "")), hash: await page.evaluate(() => location.hash) });
  const left = await state();
  await page.getByRole("searchbox").fill("light of tabor");
  await page.keyboard.press("Enter");
  await settle();
  test("Navigate to another entity", (await heading()) === "The light of Tabor");
  await panel.locator(".chips button", { hasText: "1368" }).click();
  await settle();
  await panel.getByRole("button", { name: "Back to The light of Tabor" }).click();
  await settle();
  await panel.getByRole("button", { name: "Back to St. Gregory Palamas" }).click();
  await page.waitForTimeout(900);
  const back = await state();
  test("Return to Palamas without losing the intended research context", JSON.stringify(left) === JSON.stringify(back), `${back.title}, ${back.year}, ${back.hash}`);
  if (JSON.stringify(left) !== JSON.stringify(back)) console.log(left, back);
  await page.goForward();
  await settle();
  note("the browser's Forward button works too", (await heading()) === "The light of Tabor");

  await panel.getByRole("button", { name: "Copy link" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  const other = await context.newPage();
  await other.goto(copied);
  await other.locator(".face.self").waitFor();
  await other.waitForTimeout(400);
  note("a copied link opens the same view", (await other.locator(".panel h2").first().innerText()) === "The light of Tabor" && (await other.locator(".ties .ally").count()) === 0 && Math.abs(Number(await other.locator("input[type=range]").inputValue()) - Number(left.year)) < 0.011, copied.replace(/.*#/, "#"));
  for (const [address, title] of [["person-akindynos", "Gregory Akindynos"], ["council-constantinople-1351", "Council of Constantinople, 1351"], ["work-triads-1", "St. Gregory Palamas"], ["see-ephesus", "Ephesus"], ["institution-see-of-thessalonica", "See of Thessalonica"], ["idea-theosis", "Theosis"], ["person-nobody", "One map"]]) {
    await other.goto(`${url}#${address}`);
    await other.waitForTimeout(500);
    const got = await other.locator(".panel h2").first().innerText();
    note(`#${address}`, got === title && (address !== "person-nobody" || /does not hold/.test(await other.locator(".panel").innerText())) && (!address.startsWith("work") || (await other.locator(".shelf li details[open]").count()) === 1), got);
  }
  await context.close();
}
await browser.close();
console.log(failures ? `\n${failures} failed` : "\nevery step passed");
process.exit(failures ? 1 : 0);
