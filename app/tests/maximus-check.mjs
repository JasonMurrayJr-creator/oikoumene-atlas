/* Walks through the map of St. Maximus in a real browser.
   Run a preview server first, as for atlas-check.mjs. CHROME can name the browser to use. */
import { chromium } from "playwright";

const url = process.env.ATLAS_URL ?? "http://localhost:4173/atlas.html";
const webgl = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
let failures = 0;
const expect = (ok, what) => { if (!ok) { failures++; console.log("FAILED", what); } };

async function walk(browser, name, width, height, theme) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce", hasTouch: width < 860 });
  const small = width <= 860;
  page.on("pageerror", (e) => expect(false, `${name}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") expect(false, `${name}: ${m.text()}`); });
  await page.addInitScript((t) => { if (location.protocol !== "about:") localStorage.setItem("theme", t); }, theme);
  const open = async (hash, sign = ".face.self") => {
    await page.goto("about:blank");
    await page.goto(`${url}#${hash}`);
    await page.locator(sign).first().waitFor();
    await page.waitForTimeout(700);
  };
  const card = () => page.locator(".chapter").innerText();
  const range = page.getByRole("slider", { name: "Year" });

  await open("map");
  await page.getByRole("button", { name: "St. Maximus the Confessor" }).click();
  await page.waitForTimeout(400);
  expect((await page.locator(".face").count()) === 24, `${name}: the strip of centuries leads to the 24 people of Maximus`);
  expect(/--maximus$/.test(page.url()), `${name}: the address names him`);
  const strip = await page.locator(".centuries button").evaluateAll((all) => all.map((b) => { const r = b.getBoundingClientRect(); return [r.left, r.right]; }).sort((a, b) => a[0] - b[0]));
  expect(strip.length === 3 && strip.every(([l, r], i) => l >= 0 && r <= width && (!i || strip[i - 1][1] <= l)), `${name}: the three names on the strip stand apart: ${JSON.stringify(strip)}`);
  await open("person-maximus--maximus");
  expect((await page.locator(".questions .statement").count()) >= 20, `${name}: every reading of the open questions is in his panel`);

  /* At every stop on his road he is on the screen, and nothing lies over him. */
  await open("map--maximus--at-0580-10");
  let stops = 0;
  const next = page.getByRole("button", { name: "Next event" });
  while (stops < 60 && !(await next.isDisabled())) {
    await next.click();
    await page.waitForTimeout(60);
    stops++;
    const look = () => page.evaluate(() => {
      const face = document.querySelector(".face.self > span").getBoundingClientRect();
      const [x, y] = [face.x + face.width / 2, face.y + face.height / 2];
      const top = document.elementFromPoint(x, y);
      return top?.closest(".face") ? "" : `${Math.round(x)}, ${Math.round(y)} is under ${top?.closest(".chapter, .timeline, .layers, .search-dock, .site-bar")?.className ?? top?.className ?? "nothing"}`;
    });
    let covered = await look();
    for (let i = 0; covered && i < 10; i++) { await page.waitForTimeout(100); covered = await look(); }
    if (covered) expect(false, `${name}: at ${(await card()).split("\n").slice(0, 2).join(", ")} he is out of sight: ${covered}`);
    expect(await page.locator(".chapter").evaluate((e) => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1), `${name}: the text at stop ${stops} fits its card`);
  }
  expect(stops > 18, `${name}: ${stops} events on the road`);

  for (const [year, on] of [["0590-00", []], ["0636-30", ["cyprus-636"]], ["0649-80", ["lateran-649"]], ["0681-00", ["constantinople-680"]]]) {
    await open(`map--maximus--at-${year}`, ".chapter");
    const there = await page.locator("[data-council]").evaluateAll((all) => all.map((e) => e.dataset.council.replace("event:", "")));
    expect(there.join() === on.join(), `${name}: councils on the map at ${year}: ${there.join() || "none"}`);
  }
  await open("map--maximus--at-0662-60");
  expect(/Schemaris[\s\S]*Third exile, under Constans II/.test(await card()), `${name}: in August 662 he is at Schemaris`);
  expect((await page.locator("circle.region").count()) >= 1 && (await page.locator(".face.self.somewhere").count()) === 1, `${name}: a disputed site is drawn as a region`);
  await open("map--maximus--at-0681-00", ".chapter");
  expect(/did not name him/.test(await card()), `${name}: after his death the card tells of the council of 680`);
  const side = async (year) => { await range.fill(String(year)); return page.locator(".face", { hasText: "Pyrrhus" }).first().getAttribute("class").catch(() => ""); };
  const [friend, foe] = [await side(646.5), await side(654.2)];
  expect(friend !== foe, `${name}: the ring of Pyrrhus changes between 646 and 654 (${friend} / ${foe})`);
  await open("council-lateran-649--maximus--at-0649-80", ".panel h2");
  expect(/Lateran/.test(await page.locator(".panel h2").innerText()), `${name}: the council opens`);

  if (!small) expect(await page.evaluate(() => document.querySelector(".timeline").getBoundingClientRect().top - (document.querySelector(".panel")?.getBoundingClientRect().bottom ?? 0) > 0), `${name}: the panel stops above the timeline`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: nothing runs off the side`);
  await page.close();
  console.log("walked", name, `(${stops} events)`);
}

const [full, plain] = await Promise.all([webgl, ["--disable-gpu", "--disable-webgl", "--disable-webgl2", "--disable-software-rasterizer"]].map((args) => chromium.launch({ executablePath: process.env.CHROME, args })));
await Promise.all([
  walk(full, "desktop, dark", 1440, 900, "dark"),
  walk(full, "phone, vellum", 390, 844, "light"),
  walk(plain, "desktop, no WebGL", 1280, 800, "light"),
]);
await Promise.all([full.close(), plain.close()]);
console.log(failures ? `${failures} checks failed` : "every check passed");
process.exit(failures ? 1 : 0);
