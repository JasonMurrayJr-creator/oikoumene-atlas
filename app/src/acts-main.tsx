import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./fonts";
import "./look.css";
import "./atlas.css";
import "./council-page.css";
import "./acts-page.css";
import { createActs, type ActsFile, type Guide } from "./acts-model";
import { ActsPage } from "./acts-page";
import type { CouncilConfig } from "./council-model";

/* The steps themselves are the public data files of the atlas, in the data folder at the top of the repository. */
const files = import.meta.glob("../../data/*_acts.json", { import: "default" });
const guides = import.meta.glob("../data/acts/*.json", { import: "default" });
const configs = import.meta.glob("../data/councils/*.json", { import: "default" });

const id = document.documentElement.dataset.council!;
const [file, guide, config] = (await Promise.all([files[`../../data/${id.replace("-", "_")}_acts.json`]!(), guides[`../data/acts/${id}.json`]!(), configs[`../data/councils/${id}.json`]!()])) as [ActsFile, Guide, CouncilConfig];

createRoot(document.getElementById("root")!).render(<StrictMode><ActsPage acts={createActs(file, guide)} config={config} /></StrictMode>);
