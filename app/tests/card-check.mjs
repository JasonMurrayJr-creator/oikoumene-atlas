/* Drags the card that says where the saint is, makes it smaller and puts it back, with a mouse and with a finger. Run it like atlas-check.mjs. SHOTS can name a folder for pictures. */
import { chromium } from "playwright";

const url = process.env.ATLAS_URL ?? "http://localhost:4173/atlas.html";
let failures = 0;
const expect = (ok, what) => { if (!ok) { failures++; console.log("FAILED", what); } };
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--disable-3d-apis"] });

async function walk(name, width, height, theme) {
  const touch = width < 860;
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce", hasTouch: touch });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => expect(false, `${name}: ${e.message}`));
  await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
  await page.goto(`${url}#map--at-1351-50`);
  const card = page.locator(".chapter");
  await card.waitFor();
  const shot = async (what) => { if (process.env.SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.SHOTS}/${name}-${what}.png` }); } };
  const box = () => card.boundingBox();
  const line = () => page.locator(".timeline").boundingBox();
  /* On a small phone there is too little space above the timeline, and the card may stand over it. */
  const floor = async () => (height < 700 && touch ? height : (await line()).y);
  const fits = () => card.evaluate((e) => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1);
  const cdp = await context.newCDPSession(page);
  const drag = async (from, to) => {
    if (!touch) { await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(...to, { steps: 8 }); return page.mouse.up(); }
    const at = ([x, y]) => [{ x, y }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(from) });
    for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(from.map((n, j) => n + ((to[j] - n) * i) / 8)) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  await shot("first");

  const full = await box();
  const words = (await card.locator(".words").textContent());
  await page.getByRole("button", { name: "Make the card smaller" }).click();
  const small = await box();
  expect(small.width * small.height < full.width * full.height * 0.8, `${name}: smaller, from ${full.width}x${full.height} to ${small.width}x${small.height}`);
  expect((await card.locator(".words").textContent()) === words && (await fits()), `${name}: every word is still there`);
  expect(await card.locator("p").evaluateAll((all) => all.every((p) => parseFloat(getComputedStyle(p).fontSize) >= 13)), `${name}: no text under 13 pixels`);
  console.log(name, `${full.width}x${Math.round(full.height)} to ${small.width}x${Math.round(small.height)}`);
  await shot("small");

  /* By the middle of its text, as a reader would take it. */
  const middle = [small.x + small.width / 2, small.y + small.height / 2];
  await drag(middle, [middle[0] + 40, middle[1] + 60]);
  const moved = await box();
  expect(Math.abs(moved.x - small.x - 40) < 2 && Math.abs(moved.y - small.y - 60) < 2, `${name}: follows the hand, moved ${moved.x - small.x}, ${moved.y - small.y}`);
  await drag([moved.x + 60, moved.y + 50], [width + 300, height + 300]);
  const corner = await box();
  expect(corner.x + corner.width <= width && corner.y + corner.height <= (await floor()), `${name}: stays on the screen, and off the timeline where there is room`);
  await shot("moved");

  await page.reload();
  await card.waitFor();
  const again = await box();
  expect(Math.abs(again.x - corner.x) < 2 && Math.abs(again.y - corner.y) < 2 && again.width === corner.width, `${name}: is found where it was left`);
  await page.getByRole("slider", { name: "Year" }).fill("1340");
  for (let i = 0; i < 14; i++) {
    await page.getByRole("button", { name: "Next event" }).click();
    await page.waitForTimeout(900);
    const [b, low] = [await box(), await floor()];
    expect(b.y >= 0 && b.y + b.height <= low + 1 && (await fits()), `${name}: fits at event ${i}`);
    const face = await page.locator(".face.self").boundingBox();
    const [x, y] = [face.x + face.width / 2, face.y + face.height / 2];
    expect(!(x > b.x && x < b.x + b.width && y > b.y && y < b.y + b.height), `${name}: he is not under the card at event ${i}`);
  }
  await shot("later");
  const before = await box();
  await page.getByRole("button", { name: "Move the card with the arrow keys" }).focus();
  await page.keyboard.press("ArrowUp");
  expect(Math.abs(before.y - (await box()).y - 24) < 2, `${name}: the arrow keys move it`);
  await page.getByRole("button", { name: "Make the card larger" }).click();
  await shot("large-moved");
  await page.getByRole("button", { name: "Put the card back" }).click();
  const home = await box();
  expect(home.x === full.x && home.y === full.y && home.width === full.width, `${name}: goes back to its place`);
  await context.close();
}
await Promise.all([walk("desktop", 1440, 900, "dark"), walk("laptop", 1100, 720, "light"), walk("phone", 390, 844, "dark"), walk("small phone", 320, 640, "light")]);
await browser.close();
console.log(failures ? `${failures} checks failed` : "every check passed");
process.exit(failures ? 1 : 0);
