import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative addresses, so the built pages work from any folder of the site.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    assetsDir: "built",
    chunkSizeWarningLimit: 1200,
    rolldownOptions: { input: ["index.html", "atlas.html", "nicaea-325.html", "constantinople-1351.html", "palamas-death-date.html"] },
  },
});
