/* Opens the search of the whole site in a real browser, on a desktop and a phone: the window over a page, the page of results,
   and the way to a record, a statement and a name that cannot be placed. Needs the built site at port 4173 and CHROME. */
import { chromium } from "playwright";

const SITE = "http://localhost:4173/";
const browser = await chromium.launch({ executablePath: process.env.CHROME });
let bad = 0;
const shows = (page, what) => page.locator(what).waitFor({ timeout: 5000 }).then(() => true, () => false);
const expect = (ok, what) => { if (!ok) bad++; console.log(ok ? "ok  " : "BAD ", what); };
for (const [name, width, height] of [["desktop", 1280, 800], ["phone", 390, 844]]) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("pageerror", (e) => expect(false, `${name}: ${e}`));
  await page.goto(`${SITE}nicaea-325.html#NIC-134`);
  await page.locator(".other-lists a").first().waitFor();
  expect(/341/.test(await page.locator(".other-lists").innerText()), `${name}: the card of Eusebius of Nicomedia names the council of 341`);
  const inside = await page.evaluate(() => [...document.querySelectorAll(".site-bar nav > *")].filter((e) => e.checkVisibility()).every((e, i, all) => { const r = e.getBoundingClientRect(); return r.right <= innerWidth && (!i || r.left >= all[i - 1].getBoundingClientRect().right || r.top > all[i - 1].getBoundingClientRect().top + 20); }));
  expect(inside, `${name}: nothing in the bar overlaps or runs out`);
  await page.keyboard.press("/");
  await page.keyboard.type("juvenal jerusalem");
  await page.locator("dialog a.result").first().waitFor();
  expect((await page.locator("dialog li").first().locator(".lists a").allInnerTexts()).join() === "Ephesus 431,Ephesus 449,Chalcedon 451", `${name}: Juvenal is listed at three councils`);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.waitForURL("**/ephesus-431.html#EPH-009");
  expect(/Juvenal/.test(await page.locator(".panel .stance").innerText()), `${name}: Enter on a result opens his record`);
  await page.goto(`${SITE}search.html?q=icons`);
  const act = page.locator('a.result[href*="#act-"]').first();
  await act.click();
  expect(await shows(page, ".found"), `${name}: a decision opens on its council page, marked`);
  await page.goto(`${SITE}search.html?q=mansi`);
  expect((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${name}: the page of results fits the screen`);
  await page.goto(`${SITE}carthage-256.html#unplaced-3`);
  expect(await shows(page, "li.found"), `${name}: a name that cannot be placed is opened and marked`);
  await page.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
