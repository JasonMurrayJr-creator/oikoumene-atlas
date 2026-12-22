/* Follows Palamas across the map frame by frame and fails if he ever leaps. Needs the preview server, like atlas-check.mjs. */
import { chromium } from "playwright";

const url = process.env.ATLAS_URL ?? "http://localhost:4173/atlas.html";
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--disable-3d-apis"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto(url);
await page.locator(".face.self").waitFor();
await page.waitForTimeout(500);
let failures = 0;

/* The largest speed in pixels a second, and the distance covered, while something happens. */
async function follow(what, seconds, act) {
  await page.evaluate(() => {
    window.trail = [];
    const note = () => {
      const m = new DOMMatrix(getComputedStyle(document.querySelector(".face.self")).transform);
      window.trail.push([performance.now(), m.e, m.f]);
      window.noting = requestAnimationFrame(note);
    };
    note();
  });
  await act();
  await page.waitForTimeout(seconds * 1000);
  const trail = await page.evaluate(() => { cancelAnimationFrame(window.noting); return window.trail; });
  const steps = trail.slice(1).map(([t, x, y], i) => ({ far: Math.hypot(x - trail[i][1], y - trail[i][2]), time: t - trail[i][0] }));
  const total = steps.reduce((n, s) => n + s.far, 0);
  const leap = Math.max(...steps.map((s) => s.far / Math.max(s.time, 16) * 1000));
  const ok = leap < 1000;
  if (!ok) failures++;
  console.log(ok ? "smooth" : "LEAPS ", what, `${Math.round(total)} px travelled, fastest ${Math.round(leap)} px a second`);
}
const range = page.getByRole("slider", { name: "Year" });
const next = page.getByRole("button", { name: "Next event" });
const play = (year, speed) => async () => {
  await page.getByRole("button", { name: speed, exact: true }).click();
  await range.fill(String(year));
  await page.waitForTimeout(3000);
  await page.getByRole("button", { name: "Play the years" }).click();
};
const pause = () => page.getByRole("button", { name: "Pause" }).click();

await follow("playing from all years", 4, () => page.getByRole("button", { name: "Play the years" }).click());
await pause();
await follow("dragged far ahead", 4, () => range.fill("1352.5"));
await follow("next event, six times quickly", 5, async () => { for (let i = 0; i < 6; i++) { await next.click(); await page.waitForTimeout(300); } });
await follow("back again", 4, async () => { for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Previous event" }).click(); });
await follow("captivity at normal speed", 24, play(1354, "Normal"));
await pause();
await follow("Thessalonica to Constantinople at fast speed", 9, play(1340.9, "Fast"));
await pause();
await follow("embassy of 1347 at fast speed", 12, play(1347.6, "Fast"));
await pause();
await browser.close();
process.exit(failures ? 1 : 0);
