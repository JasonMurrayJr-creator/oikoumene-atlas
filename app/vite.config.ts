import { readFileSync, readdirSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const { councils } = JSON.parse(readFileSync(new URL("data/site/councils.json", import.meta.url), "utf8")) as { councils: { id: string }[] };
const acts = readdirSync(new URL("data/acts", import.meta.url));

// Relative addresses, so the built pages work from any folder of the site.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    assetsDir: "built",
    chunkSizeWarningLimit: 1200,
    rolldownOptions: { input: ["index.html", "atlas.html", "palamas-death-date.html", "method.html", "patriarchates.html", "search.html", ...councils.map((c) => `${c.id}.html`), ...acts.map((f) => f.replace(".json", "-acts.html"))] },
  },
});
