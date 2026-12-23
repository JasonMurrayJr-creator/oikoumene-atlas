import data from "../data/site/councils.json";

/* The 36 councils of the atlas, in order of time, and where the page of each one is. */
export const LIVE_SITE = "https://jasonmurrayjr-creator.github.io/oikoumene-atlas/";
export interface CouncilEntry { id: string; year: number; name: string; where: string; text: string; unit: string; count: number; host: [number, number]; receivedLabel: string; received: string[]; note: string | null; data: string }
export const councils = data.councils as unknown as CouncilEntry[];
export const { collections, tiers } = data;
export const councilById = new Map(councils.map((c) => [c.id, c]));

/* Pages already built in the shared look. The others still open on the live site. */
const BUILT = new Set(["nicaea-325", "constantinople-1351"]);
export const isBuilt = (id: string) => BUILT.has(id);
export const pageOf = (id: string) => `${isBuilt(id) ? "./" : LIVE_SITE}${id}.html`;

const CHURCHES: Record<string, string> = { eo: "Eastern Orthodox", cath: "Catholic", oo: "Oriental Orthodox", coe: "Church of the East" };
export const churchOf = (code: string) => CHURCHES[code.replace("*", "")]! + (code.endsWith("*") ? "*" : "");
