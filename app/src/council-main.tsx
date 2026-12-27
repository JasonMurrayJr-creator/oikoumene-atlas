import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./fonts";
import "./look.css";
import "./atlas.css";
import "./council-page.css";
import corrections from "../data/attestations/corrections.json";
import editionChecks from "../data/attestations/edition-checks.json";
import { resolveActs } from "./acts";
import { createCouncil, type CouncilConfig } from "./council-model";
import type { EditionCheck, Unplaced } from "./corrections";
import { CouncilPage, type Story } from "./council-page";
import type { Claim, CouncilActs } from "./schema";
import { councilById } from "./site";

/* Every council page starts here. The page names its council on the html element, and only the files of that council are loaded. */
interface RecordFile { header: { metadata?: { unmapped_entries?: Unplaced[]; unmapped_signatories?: Unplaced[] } }; records: { id: string }[] }
type Card = { event: string; outcome: string; presided: string };
const open = <T,>(files: Record<string, () => Promise<unknown>>, path: string) => files[path]!() as Promise<T>;

const configs = import.meta.glob("../data/councils/*.json", { import: "default" });
const recordFiles = import.meta.glob("../data/attestations/councils/*.json", { import: "default" });
const studies = import.meta.glob(["../data/*/council-acts.json", "../data/*/council-act-claims.json", "../data/*/council-claims.json", "../data/*/councils.json", "!../data/site/*", "../data/*/entities.json", "../data/entities.json"], { import: "default" });

/* The statements on what a council did are the same ones the map of the saints shows. */
async function storiesOf(story: CouncilConfig["story"]): Promise<Story[]> {
  if (!story) return [];
  const file = <T,>(name: string) => open<T[]>(studies, `../data/${story.study}/${name}.json`);
  const own = `../data/${story.study}/entities.json`;
  const [acts, claims, dates, cards, entities] = await Promise.all([
    file<CouncilActs>("council-acts"), file<Claim>("council-act-claims"), file<Claim>("council-claims"),
    `../data/${story.study}/councils.json` in studies ? file<Card>("councils") : [],
    open<{ id: string; name: string }[]>(studies, own in studies ? own : "../data/entities.json"),
  ]);
  const byId = new Map(claims.map((c) => [c.id, c]));
  return story.events.map((event) => {
    const card = cards.find((c) => c.event === event);
    return {
      name: entities.find((e) => e.id === event)!.name, outcome: card?.outcome, presided: card?.presided,
      date: dates.find((c) => c.entity === event), acts: resolveActs(acts.find((a) => a.event === event)!, byId),
    };
  });
}

const id = document.documentElement.dataset.council!;
const file = councilById.get(id)!.data.replace("_sees.geojson", ".json");
const [config, { header, records }] = await Promise.all([
  open<CouncilConfig>(configs, `../data/councils/${id}.json`),
  open<RecordFile>(recordFiles, `../data/attestations/councils/${file}`),
]);
const council = createCouncil(config, records, corrections, header.metadata?.unmapped_entries ?? header.metadata?.unmapped_signatories, (editionChecks as Record<string, EditionCheck>)[file]);
const stories = await storiesOf(config.story);

createRoot(document.getElementById("root")!).render(<StrictMode><CouncilPage council={council} stories={stories} /></StrictMode>);
