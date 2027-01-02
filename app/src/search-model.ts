import built from "../data/site/search.json";
import { councilById, nameOf } from "./site";

/* The search of the whole site. The data is made by scripts/make_search_data.mjs and is loaded when someone first opens the search. */

export type Kind = "council" | "man" | "city" | "person" | "idea" | "institution" | "work" | "act" | "unplaced" | "page";
type Listed = [record: string, council: number, degree?: 1 | 2, why?: string];
interface Man { n: string; s: string; m: string; k: string; g?: 1; r: Listed[]; p?: [man: number, record: string, council: number, why: string][]; a?: string; d?: string; f?: string }
interface City { n: string; m: string; k: string; d?: string; h?: string; r: [record: string, council: number, entries: number][] }
interface Other { t: Kind; n: string; d: string; h: string; f?: string }
const data = built as unknown as { councils: string[]; men: Man[]; cities: City[]; others: Other[]; unplaced: [name: string, see: string, council: number, note: string, at: number][] };

export interface Mark { text: string; href: string }
export interface Hit {
  kind: Kind; name: string; detail: string; href: string; face?: string;
  /* The councils where this man or city is listed. */
  lists: Mark[];
  /* Why several entries are shown as one man, and which others may be him. */
  joined?: string; perhaps?: (Mark & { why: string })[];
}
interface Entry { hit: () => Hit; kind: Kind; name: string[]; place: string[]; rest: string[]; weight: number }

const councils = data.councils.map((id) => councilById.get(id)!);
/* "Ephesus 431". Where a council is named after something else, the city comes from the place. */
const short = (at: number) => { const c = councils[at]!; return `${c.where.split(/,| · | and | \(/)[0]} ${c.year}`; };
const recordLink = (record: string, council: number) => `./${data.councils[council]}.html#${record}`;

/* Accents, breathings and case never matter. */
export const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/[ʿʾ’‘']/g, "").replace(/ı/g, "i").replace(/ς/g, "σ").toLowerCase();
const split = (s: string) => plain(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/* Greek, Latin and English spellings of one name come out the same: Kyrillos, Cyrillus and Cyril. */
export const loose = (word: string) => (word.length < 4 ? word : word.replace(/ph/g, "f").replace(/th/g, "t").replace(/ch|k|q/g, "c").replace(/y|j/g, "i").replace(/[ao]e/g, "e").replace(/ou/g, "u").replace(/(.)\1/g, "$1").replace(/(i?[uo]s|es|e|i)$/, ""));
const SAME = [["john", "joannes", "johannes", "ioannes", "yohannan", "giovanni"], ["james", "jacob", "iacobus", "jacobus", "yaqob"], ["stephen", "stephanus", "stephanos"], ["peter", "petrus", "petros"], ["basil", "basilius", "basileios", "vasilios"], ["nicholas", "nicolaus", "nikolaos"], ["gregory", "gregorius", "gregorios"], ["augustine", "augustinus"], ["hosius", "ossius"], ["constantinople", "byzantium", "istanbul", "constantinopolis"], ["simeon", "symeon", "shemon"], ["mark", "marcus", "markos"], ["elias", "elijah", "helias"], ["isaiah", "isaias"], ["antony", "anthony", "antonius", "antonios"]];
const others = new Map(SAME.flatMap((set) => set.map((w) => [w, set.filter((o) => o !== w)] as const)));

const joinedNote = (m: Man) => {
  const steps = m.r.filter((r) => r[2]);
  if (!steps.length) return undefined;
  if (steps.every((r) => r[2] === 2)) return "One man, as the records themselves say";
  return steps.some((r) => r[2] === 2) ? "Partly stated in the records, partly judged by name and city" : "Probably one man: the same name and the same city";
};

const entries: Entry[] = [
  ...councils.map((c): Entry => ({
    kind: "council", name: split(`${nameOf(c)} ${c.year}`), place: split(c.where), rest: split(c.text), weight: 400,
    hit: () => ({ kind: "council", name: `${nameOf(c)}, ${c.year}`, detail: c.text, href: `./${c.id}.html`, lists: [] }),
  })),
  ...data.men.map((m): Entry => ({
    kind: m.a ? "person" : "man", name: split(m.n), place: split(m.s), rest: split([m.m, m.k, m.d, ...m.r.map((r) => councils[r[1]]!.year)].join(" ")), weight: m.r.length + (m.a ? 200 : 0) + (m.n.startsWith("St.") ? 20 : 0) + (m.g ? 10 : 0),
    hit: () => ({
      kind: m.a ? "person" : "man", name: m.n, detail: m.d ?? [m.s, m.m].filter(Boolean).join(" · "), href: m.a ? `./${m.a}` : recordLink(m.r[0]![0], m.r[0]![1]), face: m.f,
      lists: m.r.map((r) => ({ text: short(r[1]), href: recordLink(r[0], r[1]) })), joined: joinedNote(m),
      perhaps: m.p?.map(([, record, council, why]) => ({ text: short(council), href: recordLink(record, council), why })),
    }),
  })),
  ...data.cities.map((c): Entry => ({
    kind: "city", name: split(c.n), place: split(c.m), rest: split(c.k), weight: 20 + c.r.length + (c.h?.startsWith("city-") ? 100 : 0),
    hit: () => ({
      kind: "city", name: c.n, detail: [c.m, c.d ?? `in the lists of ${c.r.length} ${c.r.length === 1 ? "council" : "councils"}`].filter(Boolean).join(" · "), href: c.h ? `./${c.h}` : recordLink(c.r[0]![0], c.r[0]![1]),
      lists: c.r.map(([record, council, n]) => ({ text: n > 1 ? `${short(council)} (${n})` : short(council), href: recordLink(record, council) })),
    }),
  })),
  ...data.others.map((o): Entry => ({
    kind: o.t, name: split(o.n), place: [], rest: split(o.d), weight: o.t === "person" ? 200 : o.t === "page" ? 10 : 100,
    hit: () => ({ kind: o.t, name: o.n, detail: o.d, href: `./${o.h}`, face: o.f, lists: [] }),
  })),
  ...data.unplaced.map(([name, see, council, note, at]): Entry => ({
    kind: "unplaced", name: split(name), place: split(see), rest: split(`${councils[council]!.year}`), weight: 0,
    hit: () => ({ kind: "unplaced", name, detail: [see, short(council), note].filter(Boolean).join(" · "), href: `./${data.councils[council]}.html#unplaced-${at}`, lists: [] }),
  })),
];

/* What the councils decided and what the panels say. This file is larger, so it follows the rest. */
type Text = [where: number | string, title: string, text: string, href: string];
let loading: Promise<void> | undefined;
export const loadTexts = () => (loading ??= import("../data/site/search-texts.json").then(({ default: rows }) => {
  for (const [where, title, text, href] of rows as unknown as Text[]) entries.push({
    kind: "act", name: split(title), place: split(typeof where === "number" ? `${nameOf(councils[where]!)} ${councils[where]!.year}` : where), rest: split(text), weight: 0,
    hit: () => ({ kind: "act", name: title, detail: text, href: `./${href}`, lists: [{ text: typeof where === "number" ? short(where) : where, href: `./${href}` }] }),
  });
}));

/* The lower the better. A whole word in the name comes first, the start of one next, and other spellings and notes after. */
const soft = new Map<string, string>();
const softly = (w: string) => soft.get(w) ?? (soft.set(w, loose(w)), soft.get(w)!);
function inWords(words: string[], term: string, bare: string): number {
  let best = Infinity;
  for (const w of words) {
    if (w === term) return 0;
    const d = w.startsWith(term) ? 1 : softly(w) === bare && bare.length > 2 ? 2 : bare.length > 3 && softly(w).startsWith(bare) ? 3 : term.length > 3 && w.includes(term) ? 4 : Infinity;
    if (d < best) best = d;
  }
  return best;
}
function score(e: Entry, terms: string[][]): number {
  let sum = 0;
  for (const spellings of terms) {
    let best = Infinity;
    spellings.forEach((term, i) => {
      const bare = softly(term);
      const off = i ? 1.5 : 0;
      best = Math.min(best, inWords(e.name, term, bare) + off, inWords(e.place, term, bare) + 2 + off, inWords(e.rest, term, bare) + 5 + off);
    });
    if (best === Infinity) return Infinity;
    sum += best;
  }
  /* "Nicaea" is more a city called Nicaea than "Nicaea near somewhere else". */
  return sum + Math.min(e.name.length, 12) * 0.05;
}

export const GROUPS: { id: string; label: string; kinds: Kind[] }[] = [
  { id: "people", label: "People and bishops", kinds: ["person", "man"] },
  { id: "cities", label: "Cities", kinds: ["city"] },
  { id: "councils", label: "Councils", kinds: ["council"] },
  { id: "acts", label: "Decisions, canons and accounts", kinds: ["act"] },
  { id: "ideas", label: "Ideas, institutions and writings", kinds: ["idea", "institution", "work"] },
  { id: "pages", label: "Pages", kinds: ["page"] },
  { id: "unplaced", label: "Names that cannot be placed", kinds: ["unplaced"] },
];
export interface Found { id: string; label: string; total: number; best: number; hits: (most: number) => Hit[] }

const SMALL = new Set(["of", "the", "st", "saint", "and", "at", "in", "bishop", "council"]);
export function searchSite(query: string): Found[] {
  const all = split(query);
  /* "Bishop of Tarsus" looks for Tarsus, but "council" alone still finds councils. */
  const meant = all.filter((w) => !SMALL.has(w));
  const terms = (meant.length ? meant : all).map((w) => [w, ...(others.get(w) ?? [])]);
  if (!terms.length) return [];
  const byKind = new Map<Kind, { e: Entry; s: number }[]>();
  for (const e of entries) {
    const s = score(e, terms);
    if (s < Infinity) (byKind.get(e.kind) ?? byKind.set(e.kind, []).get(e.kind)!).push({ e, s });
  }
  return GROUPS.flatMap(({ id, label, kinds }) => {
    const rows = kinds.flatMap((k) => byKind.get(k) ?? []).sort((a, b) => a.s - b.s || b.e.weight - a.e.weight);
    return rows.length ? [{ id, label, total: rows.length, best: rows[0]!.s, hits: (most: number) => rows.slice(0, most).map((r) => r.e.hit()) }] : [];
  }).sort((a, b) => a.best - b.best);
}
