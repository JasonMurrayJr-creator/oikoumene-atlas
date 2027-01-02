import data from "../data/site/councils.json";

/* The 58 councils of the atlas, in order of time, and where the page of each one is. */
export const LIVE_SITE = "https://jasonmurrayjr-creator.github.io/oikoumene-atlas/";
export interface CouncilEntry { id: string; year: number; name: string; where: string; text: string; count: number; placed: number; unplaced: number; host: [number, number]; receivedLabel: string; received: string[]; note: string | null; data: string }
export const councils = data.councils as unknown as CouncilEntry[];
export const { collections, tiers } = data;
export const councilById = new Map(councils.map((c) => [c.id, c]));

/* The maps show entries in the lists. They are not a count of people or of sees: a few names stand in a list twice, and some sees sent two people. */
export function tally(c: CouncilEntry): string {
  const rest = c.count - c.placed + c.unplaced;
  return `${c.placed} ${c.placed === 1 ? "entry" : "entries"} on the map${rest ? `, ${rest} more not placed` : ""}`;
}

/* Some names end in the year ("Council of Paris, 614"), so that two councils of one city can be told apart. */
export const nameOf = (c: Pick<CouncilEntry, "name" | "year">) => c.name.replace(new RegExp(`, ${c.year}$`), "");
export const withYear = (c: Pick<CouncilEntry, "name" | "year">) => `${nameOf(c)}, ${c.year}`;

export const pageOf = (id: string) => `./${id}.html`;

const CHURCHES: Record<string, string> = { eo: "Eastern Orthodox", cath: "Catholic", oo: "Oriental Orthodox", coe: "Church of the East" };
export const churchOf = (code: string) => CHURCHES[code.replace("*", "")]! + (code.endsWith("*") ? "*" : "");
