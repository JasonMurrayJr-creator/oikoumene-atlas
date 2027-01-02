export const LIKELY: number;
export const FARTHEST: number;
export function namesOf(name: string): Set<string>;
export function searchData(): { search: { councils: string[]; men: { n: string; r: [string, number, number?, string?][] }[] }; texts: [number | string, string, string, string][]; same: Record<string, unknown>; counts: Record<string, number> };
export function filesOf(made: ReturnType<typeof searchData>): Record<string, string>;

