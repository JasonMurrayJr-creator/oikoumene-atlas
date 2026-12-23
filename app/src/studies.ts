import { createContext, useContext } from "react";
import type { Study } from "./atlas-data";
import { athanasius } from "./studies/athanasius";
import { palamas } from "./studies/palamas";

/* In order of time. The map opens on Palamas, and links that name no study belong to him. */
export const studies: Study[] = [athanasius, palamas];
export const first = palamas;
export { athanasius, palamas };

const Current = createContext<Study>(first);
export const StudyProvider = Current.Provider;
/* The study on the screen. */
export const useStudy = () => useContext(Current);
