export const cities: string[];
export function cityList(): { id: string }[];
export function cityData(id: string): { places: Record<string, unknown>; gaps: { after: number; before: number }[]; entries: { council: string; record: string; at: string; same?: string; maybe?: string }[] };
