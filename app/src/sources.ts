import sourceRows from "../data/sources.json";
import athanasiusSources from "../data/athanasius/sources.json";
import maximusSources from "../data/maximus/sources.json";
import ecumenicalSources from "../data/ecumenical/sources.json";
import councilSources from "../data/council-sources.json";
import spreadSources from "../data/spread/sources.json";
import type { Source } from "./schema";

/* Every source the site cites, by its id. */
export const sources = new Map(([...sourceRows, ...athanasiusSources, ...maximusSources, ...ecumenicalSources, ...councilSources, ...spreadSources] as Source[]).map((s) => [s.id, s]));
