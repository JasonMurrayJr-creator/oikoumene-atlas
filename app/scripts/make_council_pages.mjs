/* Writes the small HTML page of each council from data/site/councils.json and data/councils.
   Run it after adding a council: node scripts/make_council_pages.mjs */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url)));
const text = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

const page = (file, council, name, description, script) => writeFileSync(new URL(`../${file}.html`, import.meta.url), `<!doctype html>
<html lang="en" data-theme="dark" data-council="${council}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" type="image/svg+xml" href="./src/brand/tab.svg" />
    <title>${text(name)} · Oikoumene</title>
    <meta name="description" content="${text(description)}" />
    <script>
      try { document.documentElement.dataset.theme = localStorage.getItem("theme") || "dark"; } catch {}
    </script>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/${script}.tsx"></script>
  </body>
</html>
`);

for (const c of read("data/site/councils.json").councils) {
  const { title } = read(`data/councils/${c.id}.json`);
  const name = /\d{3}/.test(title) ? title : `${title} (${c.year})`;
  page(c.id, c.id, name, c.text, "council-main");
  /* Councils whose acts are told step by step have a second page. */
  if (existsSync(new URL(`../data/acts/${c.id}.json`, import.meta.url))) page(`${c.id}-acts`, c.id, `The acts of the ${name}, step by step`, `The ${name}, session by session, with the bishops of each list on the map.`, "acts-main");
}
