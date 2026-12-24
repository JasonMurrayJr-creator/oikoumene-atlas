/* Compares the step-by-step acts of Ephesus and Chalcedon with the pages of the first site, at every step:
   which sees are filled, faint or hollow, in which colour, which are ringed, and the same for the diagram.
   Needs the preview on port 4173 (npm run preview) and the path of a browser in CHROME. */
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const root = new URL("../../archive/first-site/", import.meta.url);
const server = createServer((q, r) => { try { r.setHeader("content-type", q.url.endsWith(".html") ? "text/html" : q.url.endsWith(".js") ? "text/javascript" : q.url.endsWith(".css") ? "text/css" : "application/octet-stream"); r.end(readFileSync(new URL(`.${q.url.split("?")[0]}`, root))); } catch { r.statusCode = 404; r.end(); } }).listen(0);
const OLD = { "#2563eb": "blue", "#2b6cb0": "blue", "#c2410c": "orange", "#b45309": "orange", "#0d9488": "teal", "#ca8a04": "gold", "#7c2d2d": "cream", "#6b7280": "grey", "#ea580c": "ember", "#b91c1c": "red" };
const NEW = { "#82aef5": "blue", "#f0a070": "orange", "#5fd0bd": "teal", "#f0c05a": "gold", "#ee7b6c": "red", "#b7a3f2": "violet", "#f29bc4": "ember", "#f4e8c8": "cream", "#93a1ac": "grey" };
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
let problems = 0;

await Promise.all(["ephesus-431", "chalcedon-451"].map(async (id) => {
  const { sessions } = JSON.parse(readFileSync(new URL(`../../data/${id.replace("-", "_")}_acts.json`, import.meta.url)));
  const context = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1300, height: 850 } });
  await context.addInitScript(() => localStorage.setItem("theme", "dark"));
  const [before, now] = [await context.newPage(), await context.newPage()];
  now.on("pageerror", (e) => { problems++; console.log(id, e.message); });
  await before.goto(`http://localhost:${server.address().port}/${id}-acts.html`);
  await before.waitForSelector("circle.mk", { state: "attached" });
  await now.goto(`http://localhost:4173/${id}-acts.html`);
  await now.waitForSelector(".sees g");
  let steps = 0, dots = 0;
  for (const s of sessions) for (const [j] of s.beats.entries()) {
    const hash = `#${s.id}-${j + 1}`;
    await before.evaluate((h) => { location.hash = h; }, hash);
    await now.evaluate((h) => { location.hash = h; }, hash);
    await now.waitForFunction((t) => document.querySelector(".moments [aria-current] b")?.textContent === t, s.beats[j].t);
    const read = (colours) => {
      const hex = (c) => { const m = c?.match(/\d+/g); return c?.startsWith("#") ? c : m && `#${m.slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`; };
      const tone = (c) => colours[hex(c)] ?? hex(c);
      const out = { map: {}, diagram: {}, title: "" };
      for (const e of document.querySelectorAll("circle.mk")) if (!["hidden", undefined].includes(e.dataset.state)) out.map[e.dataset.id] = e.dataset.state === "lit" ? tone(e.style.fill) : e.dataset.state;
      for (const e of document.querySelectorAll(".sees g[data-see]")) out.map[e.dataset.see] = e.dataset.how === "lit" ? tone(e.querySelector("circle:last-of-type").getAttribute("fill")) : e.dataset.how;
      for (const e of document.querySelectorAll("#nv-dots circle[data-id], .seats circle[data-id]")) if (Number(e.style.opacity) > 0) out.diagram[e.dataset.id] = tone(e.style.fill);
      return out;
    };
    const [a, b] = [await before.evaluate(read, OLD), await now.evaluate(read, NEW)];
    const ringed = new Set((s.beats[j].map.hl ?? []).flatMap((h) => h.ids));
    for (const part of ["map", "diagram"]) {
      const off = [...new Set([...Object.keys(a[part]), ...Object.keys(b[part])])].filter((k) => a[part][k] !== b[part][k] && !(part === "map" && ringed.has(k) && (a.map[k] ?? "ghost") === "ghost"));
      if (off.length) { problems++; console.log(id, hash, part, off.length, off.slice(0, 5).map((k) => `${k}: ${a[part][k]} -> ${b[part][k]}`).join("; ")); }
    }
    steps++;
    dots += Object.keys(a.map).length + Object.keys(a.diagram).length;
  }
  console.log(`${id}: ${steps} steps and ${dots} dots compared`);
}));
await browser.close();
server.close();
console.log(problems ? `${problems} problems` : "The acts match the first site.");
process.exit(problems ? 1 : 0);
