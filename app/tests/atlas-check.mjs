/* Walks through the map in a real browser at several sizes. Run a preview server first:
   npm run build && npm run preview -- --port 4173
   CHROME can name the browser to use. */
import { chromium } from "playwright";

const url = process.env.ATLAS_URL ?? "http://localhost:4173/atlas.html";
const start = (args) => chromium.launch({ executablePath: process.env.CHROME, args });
const webgl = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
let failures = 0;
const expect = (ok, what) => { if (!ok) { failures++; console.log("FAILED", what); } };

async function walk(browser, name, width, height, theme, map) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce", hasTouch: width < 860 });
  page.on("pageerror", (e) => expect(false, `${name}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") expect(false, `${name}: ${m.text()}`); });
  await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
  await page.goto(url);
  const small = width <= 860;
  const layers = async () => { if (small) await page.getByRole("button", { name: "Layers" }).click(); };
  const close = async () => { if (await page.locator(".panel").count()) await page.getByRole("button", { name: "Close details" }).click(); };
  await page.locator(".face.self").waitFor();
  expect((await page.locator(`[data-testid=${map}]`).count()) === 1, `${name}: uses ${map}`);
  expect((await page.locator(".face").count()) === 43, `${name}: 43 people with all years shown`);
  expect((await page.locator(".ties path").count()) === 77, `${name}: 77 links`);

  const range = page.getByRole("slider", { name: "Year" });
  const seen = {};
  for (const year of [1344.9, 1349.9, 1350.9, 1351.5, 1354.4, 1362]) {
    await range.fill(String(Math.round((year - 1295) / 0.02) * 0.02 + 1295));
    seen[year] = { caption: await page.locator(".chapter").innerText(), people: await page.locator(".face").count() };
    expect(await page.locator(".chapter").evaluate((e) => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1), `${name}: the text for ${year} fits its card`);
  }
  expect(/Blachernai/.test(seen[1344.9].caption), `${name}: in prison in 1344`);
  expect(/Lemnos/.test(seen[1349.9].caption), `${name}: on Lemnos at the end of 1349`);
  expect(/Thessalonica/.test(seen[1350.9].caption), `${name}: in Thessalonica at the end of 1350`);
  expect(/Pegai/.test(seen[1354.4].caption), `${name}: at Pegai in 1354`);
  expect(/After his death/.test(seen[1362].caption), `${name}: after his death in 1362`);
  expect(seen[1351.5].people < 43, `${name}: fewer people in one year`);
  await range.fill("1345");
  await page.getByRole("button", { name: "Next event" }).click();
  expect(/Council of Adrianople/.test(await page.locator(".chapter").innerText()), `${name}: next event after 1345 is the council of Adrianople`);
  await page.getByRole("button", { name: "Previous event" }).click();
  expect(/November 1344/.test(await page.locator(".chapter").innerText()), `${name}: the event before it is the synod of 1344`);
  await range.fill("1343.3");
  expect(/Letter to Symeon/.test(await page.locator(".writing").innerText()), `${name}: names a letter in 1343`);
  const letters = await page.locator("[data-letter]").evaluateAll((all) => all.map((e) => e.dataset.letter));
  for (const to of ["daniel", "athanasios", "dionysios"]) expect(letters.includes(`work:letter-${to}`), `${name}: a line for the letter to ${to}`);
  await page.locator(".writing li button").first().click();
  expect(await page.locator(".shelf li details[open]").count() === 1, `${name}: a name opens the work in the panel`);
  expect(/Sinkewicz 2002, p\. \d/.test(await page.locator(".shelf li details[open] .proof").innerText()), `${name}: a work shows its page`);
  await close();
  await page.getByRole("searchbox").fill("triads");
  expect((await page.locator(".find li button").count()) === 3, `${name}: search finds the three series of Triads`);
  await page.getByRole("searchbox").fill("");
  const speeds = {};
  for (const speed of ["Slow", "Fast"]) {
    await range.fill("1345");
    await page.getByRole("button", { name: speed, exact: true }).click();
    await page.getByRole("button", { name: "Play the years" }).click();
    await page.waitForTimeout(2000);
    await page.getByRole("button", { name: "Pause" }).click();
    speeds[speed] = Number(await range.inputValue()) - 1345;
  }
  expect(speeds.Slow > 0 && speeds.Fast > 2 * speeds.Slow, `${name}: slow and fast play, moved ${JSON.stringify(speeds)}`);
  await page.getByRole("button", { name: "Normal", exact: true }).click();
  await page.getByRole("button", { name: "All years" }).click();

  expect((await range.getAttribute("min")) === "1295", `${name}: the timeline begins with his birth`);
  await page.getByRole("button", { name: "Next event" }).click();
  expect(/Born/.test(await page.locator(".chapter").innerText()), `${name}: the first event is his birth`);
  await page.getByRole("button", { name: "The controversy" }).click();
  expect((await range.getAttribute("min")) === "1330" && /1335/.test(await page.locator(".moment b").innerText()), `${name}: the controversy starts in 1335`);
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Previous event" }).click();
  expect((await range.getAttribute("min")) === "1295", `${name}: stepping back past 1330 shows his whole life again`);
  await page.getByRole("button", { name: "All years" }).click();

  for (const [council, people] of [["February 1347", 24], ["Spring 1347", 14], ["1351", 37], ["1368", 26]]) {
    await layers();
    await page.locator(".council-list").getByRole("button", { name: council, exact: true }).click();
    const names = (await page.locator(".names summary span").allInnerTexts()).reduce((n, x) => n + Number(x), 0);
    expect(names === people, `${name}: ${council} lists ${people} names, found ${names}`);
    expect((await page.locator(".acts .statement").count()) > 3 && (await page.locator(".part").count()) === 3, `${name}: ${council} says what happened, and has decisions, definitions and canons`);
    if (council === "1351") {
      await page.locator(".part summary", { hasText: "Definitions" }).click();
      expect(await page.getByText("Is the energy created?").isVisible(), `${name}: the six questions of 1351 open`);
    }
    expect((await page.locator(".rays path").count()) > 0, `${name}: ${council} draws its lines`);
    if (council === "1368") expect((await page.locator(".dot.opposed:not(.dim)").count()) === 0, `${name}: nobody who signed in 1368 is marked as an opponent`);
    await close();
  }
  await layers();
  await page.getByRole("switch", { name: "Opponents" }).uncheck();
  expect((await page.locator(".ties .opponent").count()) === 0, `${name}: opponents switched off`);
  await page.getByRole("switch", { name: "Opponents" }).check();
  /* With all years shown, the faces can take every free spot beside an institution. */
  if (!small) {
    await range.fill("1347.5");
    expect((await page.locator(".house").count()) > 0, `${name}: institutions on the map`);
    await page.getByRole("button", { name: "All years" }).click();
  }
  await page.locator(".layers details summary").click();
  await page.getByRole("switch", { name: "Show on the map" }).uncheck();
  expect((await page.locator(".house").count()) === 0, `${name}: institutions switched off`);
  await page.getByRole("switch", { name: "Show on the map" }).check();
  const switches = () => page.locator(".council-list input:checked").count();
  expect((await page.locator(".dot").count()) === 0 && (await switches()) === 0, `${name}: no council is on the map with all years shown`);
  await page.getByRole("button", { name: "All", exact: true }).click();
  expect((await page.locator(".dot").count()) > 0 && (await switches()) === 9, `${name}: every council can be switched on by hand`);
  await page.getByRole("button", { name: "None", exact: true }).click();
  expect((await page.locator(".dot").count()) === 0, `${name}: councils switched off`);
  await page.getByRole("button", { name: "By date" }).click();
  await layers();
  for (const [year, on] of [[1349, 0], [1351.5, 1], [1353, 0]]) {
    await range.fill(String(year));
    expect((await switches()) === on && ((await page.locator(".dot").count()) > 0) === on > 0, `${name}: ${on} councils on the map in ${year}`);
  }
  await page.getByRole("button", { name: "All years" }).click();
  await layers();
  await layers();

  /* The card on the left folds to its heading and stays folded after a reload. A phone has the Layers button instead. */
  const fold = page.getByRole("button", { name: "Saint network" });
  expect((await fold.count()) === (small ? 0 : 1), `${name}: the saint network can be folded on a wide screen only`);
  if (!small) {
    await fold.click();
    expect(!(await page.locator(".council-list").isVisible()) && (await page.locator(".layers").boundingBox()).height < 60, `${name}: the saint network folds to its heading`);
    await page.reload();
    await page.locator(".face.self").waitFor();
    expect((await fold.getAttribute("aria-expanded")) === "false", `${name}: it stays folded after a reload`);
    await fold.click();
    expect(await page.locator(".council-list").isVisible(), `${name}: it opens again`);
  }

  await page.getByRole("searchbox").fill("zzyzx");
  expect((await page.locator(".find .none").count()) === 1, `${name}: says so when nothing matches`);
  await page.getByRole("searchbox").fill("dusan");
  await page.keyboard.press("Enter");
  expect(/Dušan/.test(await page.locator(".panel h2").innerText()), `${name}: search without accents finds Dušan`);
  await page.locator(".panel .links summary").first().click();
  expect(/Russell 2020, pp?\. \d/.test(await page.locator(".panel .proof").first().innerText()), `${name}: a link shows its page`);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  /* He comes onto the map to receive the first letter, goes, and is back in the capital from 1340. */
  for (const [year, there] of [[1335, false], [1336.42, true], [1338.5, false], [1340, true], [1340.9, true]]) {
    await page.getByRole("slider", { name: "Year" }).fill(String(year));
    await page.waitForTimeout(500);
    expect((await page.locator(".face", { hasText: "Akindynos" }).count() === 1) === there, `${name}: Akindynos is ${there ? "on" : "off"} the map in ${year}`);
    if (year === 1336.42) expect((await page.locator('[data-letter="work:letter-akindynos-1"]').count()) === 1, `${name}: the first letter goes to him`);
  }
  /* A disciple who became an opponent, and a patriarch who first ruled for Palamas. */
  const rings = async (year) => { await page.getByRole("slider", { name: "Year" }).fill(String(year)); await page.waitForTimeout(300); return page.evaluate(() => Object.fromEntries([...document.querySelectorAll(".face")].map((f) => [f.querySelector("b").textContent, f.className]))); };
  const [friend, ruled, foe] = [await rings(1340.9), await rings(1341.46), await rings(1341.9)];
  expect(/ally/.test(friend.Akindynos) && /unsided/.test(friend["John Kalekas"]), `${name}: in 1340 Akindynos is a friend and Kalekas has taken no side`);
  expect(/ally/.test(ruled["John Kalekas"]), `${name}: in June 1341 Kalekas rules for Palamas`);
  expect(/opponent/.test(foe.Akindynos) && /opponent fresh/.test(foe["John Kalekas"]), `${name}: at the end of 1341 both are opponents`);
  expect((await page.locator(".face small", { hasText: "Turns against him" }).count()) === 1, `${name}: the map says so when Kalekas turns`);
  expect((await page.locator(".panel").count()) === 0, `${name}: Escape closes the panel`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: no sideways scrolling`);
  await page.close();
  console.log("walked", name);
}

const [live, plain] = await Promise.all([start(webgl), start(["--disable-3d-apis"])]);
await Promise.all([
  walk(live, "desktop, dark", 1440, 900, "dark", "atlas-map"),
  walk(live, "phone, vellum", 390, 844, "light", "atlas-map"),
  walk(plain, "desktop, no WebGL", 1280, 800, "light", "painted-map"),
  walk(plain, "phone, no WebGL", 320, 640, "dark", "painted-map"),
]);
await Promise.all([live.close(), plain.close()]);
console.log(failures ? `${failures} checks failed` : "every check passed");
process.exit(failures ? 1 : 0);
