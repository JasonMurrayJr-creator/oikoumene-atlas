import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./fonts";
import "./look.css";
import "./atlas.css";
import "./council-page.css";
import config from "../data/councils/nicaea-325.json";
import file from "../data/attestations/councils/nicaea_325.json";
import corrections from "../data/attestations/corrections.json";
import cards from "../data/athanasius/councils.json";
import acts from "../data/athanasius/council-acts.json";
import dates from "../data/athanasius/council-claims.json";
import claims from "../data/athanasius/council-act-claims.json";
import { resolveActs } from "./acts";
import { createCouncil, type CouncilConfig } from "./council-model";
import { CouncilPage, type Story } from "./council-page";
import type { Claim, CouncilActs } from "./schema";

/* The same statements the unified map shows for this council. */
const card = cards.find((c) => c.event === config.event)!;
const story: Story = {
  outcome: card.outcome, presided: card.presided,
  date: (dates as Claim[]).find((c) => c.entity === config.event)!,
  acts: resolveActs((acts as CouncilActs[]).find((a) => a.event === config.event)!, new Map((claims as Claim[]).map((c) => [c.id, c]))),
};
const council = createCouncil(config as unknown as CouncilConfig, file.records, corrections);

createRoot(document.getElementById("root")!).render(<StrictMode><CouncilPage council={council} story={story} /></StrictMode>);
