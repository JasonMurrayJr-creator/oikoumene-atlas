/* Walks through the map of St. Athanasius in a real browser, and across to St. Gregory Palamas and back.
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
  const open = async (hash) => {
    await page.goto("about:blank");
    await page.goto(`${url}#${hash}`);
    await page.locator(".face.self").waitFor();
    await page.waitForTimeout(700);
  };
  const card = () => page.locator(".chapter").innerText();
  const range = page.getByRole("slider", { name: "Year" });

  await open("map");
  expect((await page.locator(".face").count()) === 43, `${name}: opens on the 43 people of Palamas`);
  await page.getByRole("button", { name: "St. Athanasius of Alexandria" }).click();
  await page.waitForTimeout(400);
  expect((await page.locator(".face").count()) === 37, `${name}: the strip of centuries leads to the 37 people of Athanasius`);
  expect(/--athanasius$/.test(page.url()), `${name}: the address names him`);
  expect((await page.locator(".centuries [aria-current]").count()) === 1, `${name}: the strip marks one saint`);
  await open("person-athanasius--athanasius");
  expect(await page.locator(".face.self img").evaluate((i) => i.complete && i.naturalWidth === 176), `${name}: his face is on the map`);
  await page.getByText("See the whole portrait").click();
  await page.waitForTimeout(300);
  expect(await page.locator("details.portrait img").evaluate((i) => i.naturalWidth === 760), `${name}: the whole portrait opens in his panel`);
  expect((await page.locator(".questions .statement").count()) >= 12, `${name}: all twelve open questions are in his panel`);
  expect((await page.locator(".questions h4 em").count()) >= 10, `${name}: the reading followed is marked`);

  /* At every stop on his road he is on the screen, and nothing lies over him. */
  await open("map--athanasius--at-0300-00");
  let stops = 0;
  const next = page.getByRole("button", { name: "Next event" });
  while (stops < 90 && !(await next.isDisabled())) {
    await next.click();
    await page.waitForTimeout(60);
    stops++;
    const look = () => page.evaluate(() => {
      const face = document.querySelector(".face.self > span").getBoundingClientRect();
      const [x, y] = [face.x + face.width / 2, face.y + face.height / 2];
      const top = document.elementFromPoint(x, y);
      return top?.closest(".face") ? "" : `${Math.round(x)}, ${Math.round(y)} is under ${top?.closest(".chapter, .timeline, .layers, .search-dock, .site-bar")?.className ?? top?.className ?? "nothing"}`;
    });
    /* A busy computer can take a moment to redraw. */
    let covered = await look();
    for (let i = 0; covered && i < 10; i++) { await page.waitForTimeout(100); covered = await look(); }
    if (covered) expect(false, `${name}: at ${(await card()).split("\n").slice(0, 2).join(", ")} he is out of sight: ${covered}`);
    expect(await page.locator(".chapter").evaluate((e) => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1), `${name}: the text at stop ${stops} fits its card`);
  }
  expect(stops > 40, `${name}: ${stops} events on the road`);

  await open("map--athanasius--at-0346-81");
  expect(/21 October 346[\s\S]*Alexandria/.test(await card()), `${name}: a link opens his return in October 346`);
  await open("map--athanasius--at-0346-70");
  expect(/Second exile/.test(await card()), `${name}: just before it he is still in his second exile`);
  for (const [year, on] of [["0325-50", ["nicaea-325"]], ["0330-00", []], ["0343-90", ["serdica-343", "philippopolis-343"]], ["0350-00", []]]) {
    await open(`map--athanasius--at-${year}`);
    const there = await page.locator("[data-council]").evaluateAll((all) => all.map((e) => e.dataset.council.replace("event:", "")));
    expect(there.join() === on.join(), `${name}: councils on the map at ${year}: ${there.join() || "none"}`);
    expect(((await page.locator(".dot").count()) > 0) === on.length > 0, `${name}: bishops' cities at ${year} come and go with the councils`);
  }
  await open("map--athanasius--at-0357-50");
  expect(/whereabouts unknown[\s\S]*Third exile, under Constantius II/.test(await card()), `${name}: in 357 he is in hiding`);
  expect((await page.locator("circle.region").count()) === 1 && (await page.locator(".face.self.somewhere").count()) === 1, `${name}: hiding is drawn as a region`);
  const side = async (year) => { await range.fill(String(year)); return page.locator(".face", { hasText: "Constantius" }).first().getAttribute("class").catch(() => ""); };
  const [friend, foe] = [await side(346.9), await side(356.2)];
  expect(friend !== foe, `${name}: the ring of Constantius changes between 346 and 356 (${friend} / ${foe})`);

  for (const idea of ["true-son", "word-became-man", "gods-by-grace", "spirit-not-a-creature", "monks-of-egypt", "books-of-scripture"]) {
    await open(`idea-${idea}--athanasius`);
    expect((await page.locator(".panel .guides li").count()) > 0 && (await page.locator(".panel .statement").count()) > 8, `${name}: ${idea} opens with its scholars and its statements`);
    expect(await page.locator(".panel").evaluate((e) => e.scrollWidth <= e.clientWidth), `${name}: ${idea} fits its panel`);
  }
  /* From a link between the two saints to an idea of the other one, and back. */
  await open("person-gregory-palamas");
  const link = page.locator(".other-saint details").first();
  await link.locator("summary").click();
  await link.getByRole("button", { name: "Gods by grace" }).click();
  await page.waitForTimeout(400);
  expect(/#idea-gods-by-grace--athanasius$/.test(page.url()) && (await page.locator(".face").count()) === 37, `${name}: a link between the saints leads across to the fourth century`);
  await page.locator(".panel .back").click();
  await page.waitForTimeout(500);
  expect(/St\. Gregory Palamas/.test(await page.locator(".panel h2").innerText()), `${name}: Back returns to Palamas`);

  await open("map--athanasius--at-0356-20");
  await page.getByRole("searchbox").fill("Akindynos");
  await page.locator(".find li button").first().click();
  await page.waitForTimeout(300);
  expect((await page.locator(".face").count()) === 43 && /Akindynos/.test(await page.locator(".panel h2").innerText()), `${name}: search leads across to the fourteenth century`);
  await page.locator(".panel .back").click();
  await page.waitForTimeout(500);
  expect(/--athanasius--at-0356/.test(page.url()), `${name}: Back returns to Athanasius in the same year`);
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
