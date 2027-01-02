/* The acts of a council told step by step: sessions, the moments in each, and what the map shows at each moment. */
export type Tone = "blue" | "orange" | "teal" | "gold" | "red" | "violet" | "ember" | "cream" | "grey";
export interface ActsSee {
  id: string; see: string; bishop: string; province: string; diocese: string; rank: string; lists: string[];
  /* Null where nobody can say which town is meant. Such a see is left off the map. */
  longitude: number | null; latitude: number | null;
  allegiance?: string; side_at_session_I?: string; absent_signed_by_metropolitan?: boolean;
}
export interface Mark { ids: string[]; c: string; g?: string; label?: string; x?: boolean; ring?: boolean; show?: boolean }
export interface Link { to: string; c: string; label: string; prov?: string[]; dio?: string[]; rank?: string; list?: string }
export interface Scene { lit: string | string[] | null; ghost?: string | string[]; color: "party" | "sides" | "plain"; fit: string | [number, number, number, number]; hl?: Mark[]; links?: Link | Link[]; move?: string; absent?: number; bec?: number }
export interface Quote { q: string; who?: string; page: string; doc?: number; vol?: number; cite?: string }
export interface Seats { c?: string | null; e?: string | null; etitle?: string }
export interface Moment { t: string; ref: string; text: string; quote?: Quote; src?: string | { vol: number; page: string }; map: Scene; nave?: string; diag?: Seats }
export interface Session {
  id: string; short: string; label: string; date: string; day: number; title: string; summary: string; datenote?: string;
  presided?: string; chair?: string; place: string; docs?: string; nums?: { lat: string; gk: string; lib: string }; intro: string | [number, string];
  list: { ref: string; n: number | null; kind: string; mapped: number } | null; diag?: Seats; beats: Moment[];
}
export interface ActsFile { sessions: Session[]; groups: Record<string, string[]>; sees: ActsSee[] }
export interface Guide {
  council: string; title: string; book: string; kinds: Record<string, [string, string]>; groups: Record<string, string>; lists: Record<string, string>; ghosts: Record<string, string>;
  about: { title: string; text: string[]; closed?: boolean }[]; shortLists?: Record<string, string>; seating?: Record<string, string>; accused?: Accused[];
}
/* Someone on trial, with the steps ("S1-2") at which he is accused, his own words are read out, and he is condemned. */
export interface Accused { name: string; named: string; read: string; condemned: string }
export type Step = [session: number, moment: number];

export const TONES: Record<Tone, { dark: string; light: string }> = {
  blue: { dark: "#82aef5", light: "#2b569c" }, orange: { dark: "#f0a070", light: "#8f4417" }, teal: { dark: "#5fd0bd", light: "#12695c" }, gold: { dark: "#f0c05a", light: "#a8660a" },
  red: { dark: "#ee7b6c", light: "#a52f24" }, violet: { dark: "#b7a3f2", light: "#573f9b" }, ember: { dark: "#f29bc4", light: "#a02f6c" }, cream: { dark: "#f4e8c8", light: "#4b4030" }, grey: { dark: "#93a1ac", light: "#75684f" },
};
export const toneOf = (name: string): Tone => (name in TONES ? (name as Tone) : "cream");

const keys = (k?: string | string[] | null) => (k ? [k].flat() : []);
export const onList = (s: ActsSee, k?: string | string[] | null) => keys(k).some((x) => s.lists.includes(x));

/* How a see is drawn at a moment. */
export type PlacedSee = ActsSee & { longitude: number; latitude: number };
export interface Drawn { see: PlacedSee; how: "lit" | "ghost" | "hollow"; tone: Tone; marks: Mark[] }

const SIDES: [start: string, before: Tone, label: string][] = [
  ["Cyril", "blue", "Cyril's council from the start"], ["Came over", "teal", "Came over to Cyril during the council"],
  ["Nestorius", "orange", "Nestorius' supporters and John of Antioch's council"], ["Envoys", "gold", "Envoys from the West (Rome and Carthage)"],
];
/* The groups that crossed the floor at the first session of Chalcedon, in order. */
const CROSSINGS = ["X284", "X287", "X290", "X298"];

export function createActs(file: ActsFile, guide: Guide) {
  const placed = file.sees.filter((s): s is PlacedSee => s.longitude !== null);
  const byId = new Map(placed.map((s) => [s.id, s]));
  const side = (s: ActsSee) => SIDES.find(([start]) => s.allegiance?.startsWith(start));
  const partyTone = (s: ActsSee, cameOver: boolean): Tone => {
    const tone = side(s)?.[1] ?? "grey";
    return tone === "teal" && !cameOver ? "orange" : tone;
  };
  function crossed([si, bi]: Step): Set<string> {
    const moves = file.sessions.slice(0, si + 1).flatMap((s, i) => s.beats.slice(0, i < si ? undefined : bi + 1).flatMap((b) => b.map.move ?? []));
    const groups = moves.includes("X298") ? CROSSINGS : moves.includes("X284") ? ["X284"] : [];
    return new Set(groups.flatMap((g) => file.groups[g]!));
  }
  const linksOf = (m: Scene) => (m.links ? [m.links].flat() : []);
  const linked = (l: Link) => placed.filter((s) => s.id !== l.to && s.lists.length > 0 && !s.absent_signed_by_metropolitan && (!l.prov || l.prov.includes(s.province)) && (!l.dio || l.dio.includes(s.diocese)) && (!l.rank || s.rank === l.rank) && (!l.list || s.lists.includes(l.list)));

  function draw(step: Step): Drawn[] {
    const m = file.sessions[step[0]]!.beats[step[1]]!.map;
    const over = crossed(step);
    const sideTone = (s: ActsSee): Tone => (over.has(s.id) ? "teal" : s.side_at_session_I === "R" ? "orange" : s.side_at_session_I === "L" ? "blue" : "grey");
    const links = new Map(linksOf(m).flatMap((l) => [...linked(l).map((s) => s.id), l.to].map((id) => [id, toneOf(l.c)] as const)));
    const moving = m.move ? new Set((m.move === "X284" ? ["X284"] : CROSSINGS.slice(1)).flatMap((g) => file.groups[g]!)) : null;
    return placed.flatMap((see): Drawn[] => {
      const marks = (m.hl ?? []).filter((h) => h.ids.includes(see.id));
      if (moving?.has(see.id)) marks.push({ ids: [], c: "teal" });
      const lit = onList(see, m.lit);
      const tone = links.get(see.id) ?? (m.color === "party" ? partyTone(see, lit ? m.bec !== 0 : true) : m.color === "sides" ? sideTone(see) : "cream");
      if (lit || links.has(see.id) || marks.some((h) => h.show || m.color === "party")) return [{ see, how: "lit" as const, tone, marks }];
      if (m.absent && see.absent_signed_by_metropolitan) return [{ see, how: "hollow" as const, tone: "cream" as const, marks }];
      const faint = m.color === "party" ? m.ghost : m.ghost ?? m.lit ?? "I3";
      return onList(see, faint) || marks.length ? [{ see, how: "ghost" as const, tone: "grey" as const, marks }] : [];
    });
  }

  const listName = (k: string) => guide.lists[k] ?? `In the list at ${k.replace(/^([IVX]+|PE)(\d+)$/, (_, a: string, b: string) => (a === "PE" ? `PE ${b}` : `${a}. ${b}`))}`;
  /* The key of the map: filled dots, then the faint and hollow ones, then the rings. */
  function legend(step: Step): { how: "lit" | "ghost" | "hollow" | "ring"; tone: Tone; text: string }[] {
    const m = file.sessions[step[0]]!.beats[step[1]]!.map;
    const drawn = draw(step);
    const rows: ReturnType<typeof legend> = [];
    if (m.color === "party") rows.push(...SIDES.filter(([, tone]) => drawn.some((d) => d.how === "lit" && d.tone === tone)).map(([, tone, text]) => ({ how: "lit" as const, tone, text })));
    else if (m.color === "sides") {
      rows.push({ how: "lit", tone: "blue", text: "On the officials' left: Orient, Pontus, Asia, Thrace (I. 4)" }, { how: "lit", tone: "orange", text: "On the officials' right: Egypt, Illyricum, Palestine (I. 4)" });
      if (crossed(step).size) rows.push({ how: "lit", tone: "teal", text: "Crossed the floor (I. 284–98)" });
    } else if (m.lit) rows.push({ how: "lit", tone: "cream", text: listName(keys(m.lit)[0]!) });
    rows.push(...linksOf(m).map((l) => ({ how: "lit" as const, tone: toneOf(l.c), text: l.label })));
    if (m.absent) rows.push({ how: "hollow", tone: "cream", text: "Absent, signed for by his metropolitan" });
    if (m.ghost) rows.push(...(m.color === "party" ? keys(m.ghost).map((k) => guide.ghosts[k] ?? listName(k)) : guide.ghosts[keys(m.ghost)[0]!] ? [guide.ghosts[keys(m.ghost)[0]!]!] : [m.ghost === "VI9" ? "Signed the Definition, not this decree" : "In the Session I list, not in this one"]).map((text) => ({ how: "ghost" as const, tone: "grey" as const, text })));
    for (const h of m.hl ?? []) {
      const text = h.label ?? (h.g && guide.groups[h.g]) ?? (h.ids.length === 1 ? `${byId.get(h.ids[0]!)?.see}${h.x ? " (deposed)" : ""}` : "Named at this moment");
      if (!rows.some((r) => r.text === text)) rows.push({ how: "ring", tone: toneOf(h.c), text });
    }
    return rows;
  }
  /* Whether a step such as "S1-2" has been reached. */
  const reached = (address: string, [si, bi]: Step) => {
    const [id, n] = address.split("-");
    const at = file.sessions.findIndex((s) => s.id === id);
    return at < si || (at === si && Number(n) - 1 <= bi);
  };
  return { ...file, guide, byId, reached, draw, legend, crossed, linksOf, linked, partyTone, side };
}
export type ActsModel = ReturnType<typeof createActs>;
