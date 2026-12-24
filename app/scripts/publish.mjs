/* Puts the built pages where GitHub Pages serves them: the pages at the top of the repository, everything they load in built/.
   Run "npm run build" first. The old site is kept whole in archive/first-site and is never touched here. */
import { cpSync, readdirSync, rmSync } from "node:fs";

const at = (path) => new URL(path, import.meta.url);
rmSync(at("../../built"), { recursive: true, force: true });
for (const name of readdirSync(at("../dist"))) cpSync(at(`../dist/${name}`), at(`../../${name}`), { recursive: true });
console.log(readdirSync(at("../dist")).join(" "));
