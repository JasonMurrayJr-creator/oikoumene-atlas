import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const { councils } = JSON.parse(readFileSync(new URL("data/site/councils.json", import.meta.url), "utf8")) as { councils: { id: string }[] };

// Relative addresses, so the built pages work from any folder of the site.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    assetsDir: "built",
    chunkSizeWarningLimit: 1200,
    rolldownOptions: { input: ["index.html", "atlas.html", "palamas-death-date.html", ...councils.map((c) => `${c.id}.html`), "ephesus-431-acts.html", "chalcedon-451-acts.html"] },
  },
});
