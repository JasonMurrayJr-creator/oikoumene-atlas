import placeRows from "../data/places.json";
import entityRows from "../data/entities.json";
import peopleRows from "../data/people.json";
import sourceRows from "../data/sources.json";
import disputeRows from "../data/disputes.json";
import typeRows from "../data/relationship-types.json";
import relationshipRows from "../data/relationships.json";
import linkClaims from "../data/palamas/relationship-claims.json";
import stayClaims from "../data/palamas/stays.json";
import councilRows from "../data/palamas/councils.json";
import councilClaims from "../data/palamas/council-claims.json";
import actRows from "../data/palamas/council-acts.json";
import actClaims from "../data/palamas/council-act-claims.json";
import workRows from "../data/palamas/works.json";
import workClaims from "../data/palamas/work-claims.json";
import institutionRows from "../data/palamas/institutions.json";
import ideaRows from "../data/palamas/ideas.json";
import topicClaims from "../data/palamas/topic-claims.json";
import tieClaims from "../data/palamas/tie-claims.json";
import lifeRows from "../data/palamas/life.json";
import lifeClaims from "../data/palamas/life-claims.json";
import routeIds from "../data/palamas/route.json";
import feb1347 from "../data/attestations/palamite/constantinople-1347-february.json";
import late1347 from "../data/attestations/palamite/constantinople-1347-after-may.json";
import spr1347 from "../data/attestations/palamite/constantinople-1347-spring.json";
import jul1347 from "../data/attestations/palamite/constantinople-1347-july.json";
import apr1368 from "../data/attestations/palamite/constantinople-1368.json";
import { isPlaced, records } from "./council-data";
import type { Chapter as ChapterCard, Claim, CouncilActs, CouncilCard, Dispute, Entity, PersonCard, Place, Relationship, RelationshipType, Signature, Source, TopicCard, WorkCard } from "./schema";

export type Span = { from: number; to: number; label: string };
export type Kind = NonNullable<RelationshipType["kind"]>;
export type Point = { lon: number; lat: number };

export const PALAMAS = "person:gregory-palamas";
export const FIRST_YEAR = 1295;
export const LAST_YEAR = 1369;

/* Where the timeline can begin: the year at its left edge, and the moment play starts from. */
export const beginnings = [
  { id: "birth", label: "His birth", from: FIRST_YEAR, at: 1295.68 },
  { id: "controversy", label: "The controversy", from: 1330, at: 1335 },
] as const;
export type Beginning = (typeof beginnings)[number];

export const kinds: { id: Kind; label: string }[] = [
  { id: "teacher", label: "Teachers and elders" },
  { id: "ally", label: "Allies" },
  { id: "opponent", label: "Opponents" },
  { id: "patron", label: "Rulers and patrons" },
  { id: "family", label: "Family" },
];

const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));
const places = byId(placeRows as Place[]);
const entities = byId(entityRows as Entity[]);
export const sources = byId(sourceRows as Source[]);
export const disputes = byId(disputeRows as Dispute[]);
const types = new Map((typeRows as RelationshipType[]).map((t) => [t.code, t]));

export const nameOf = (id: string) => entities.get(id)?.name ?? id;
export const placeOf = (id: string) => places.get(id)!;

export interface Stay { claim: Claim; place: Place; time: Span }
const stays: Stay[] = (stayClaims as unknown as Claim[]).map((claim) => ({ claim, place: placeOf(claim.place!), time: claim.time! }));

/* The stays the map draws, in order. The other reading of a disputed stay is only in the panel. */
export const route: Stay[] = routeIds.map((id) => stays.find((s) => s.claim.id === id)!);
export const alternatives: Stay[] = stays.filter((s) => s.claim.entity === PALAMAS && !route.includes(s));

/* A relationship has one claim for each stretch of time in which it was different, so it can give more than one link. */
export interface Link { id: string; from: string; to: string; kind: Kind; label: string; inverse: string; claim: Claim; time: Span }
export const links: Link[] = (relationshipRows as Relationship[]).flatMap((r) => {
  const type = types.get(r.type)!;
  const { kind } = type;
  return !kind ? [] : (linkClaims as unknown as Claim[]).filter((c) => c.relationship === r.id)
    .map((claim) => ({ id: claim.id, from: r.subject, to: r.object, kind, label: type.label!, inverse: type.inverse!, claim, time: claim.time! }));
});

/* A small round face for the map, and the whole picture for the panel. */
const pictures = import.meta.glob<string>("./portraits/*.webp", { eager: true, query: "?url", import: "default" });
export interface Portrait { face: string; full: string; note: string }
const portraitOf = ({ person, portrait }: PersonCard): Portrait | undefined => {
  const file = `./portraits/${person.replace("person:", "")}`;
  return portrait ? { face: pictures[`${file}-face.webp`]!, full: pictures[`${file}.webp`]!, note: portrait } : undefined;
};

export interface Person extends Omit<PersonCard, "portrait"> { id: string; name: string; portrait?: Portrait; stays: Stay[]; home: Stay; links: Link[] }

const overlap = (a: Span, b: Span) => Math.min(a.to, b.to) - Math.max(a.from, b.from);

export const people: Person[] = (peopleRows as PersonCard[]).map((card) => {
  const own = stays.filter((s) => s.claim.entity === card.person);
  const mine = links.filter((l) => l.from === card.person || l.to === card.person);
  const withPalamas = mine.filter((l) => l.from === PALAMAS || l.to === PALAMAS);
  /* With all years shown, a person stands where they were for most of their link with Palamas. */
  const shared = (s: Stay) => Math.max(...withPalamas.map((l) => overlap(l.time, s.time)), -99);
  const home = card.person === PALAMAS ? route.at(-1)! : own.reduce((a, b) => (shared(b) > shared(a) ? b : a));
  return { ...card, id: card.person, name: nameOf(card.person), portrait: portraitOf(card), stays: card.person === PALAMAS ? route : own, home, links: mine };
});
export const personById = byId(people);

export const isOn = (span: Span, t: number | null) => t === null || (span.from <= t && t <= span.to);
export const stayAt = (p: Person, t: number | null) => (t === null ? p.home : p.stays.find((s) => isOn(s.time, t)));

export interface Signer { id: string; name: string; see: string; at: Point | null; tier: string | null; note: string | null; rank: string; locator: string; sign: "signed" | "later" | "voted" | "present" | "opposed" }
export interface Titled { name: string; claim: Claim }
/* What happened at a council, what it decided and taught, and the canons it issued or relied on. */
export interface Acts { synopsis: Claim[]; decisions: Titled[]; definitions: Titled[]; definitionNote: string | null; issued: Titled[]; cited: Titled[]; canonNote: string | null }
export interface Council extends CouncilCard { id: string; name: string; claim: Claim; time: Span; place: Place; signers: Signer[]; acts: Acts }

const stated = byId(actClaims as unknown as Claim[]);
function actsOf(event: string): Acts {
  const a = (actRows as CouncilActs[]).find((x) => x.event === event)!;
  const titled = (rows: { name: string; claim: string }[]) => rows.map((r) => ({ name: r.name, claim: stated.get(r.claim)! }));
  return {
    synopsis: a.synopsis.map((c) => stated.get(c)!), decisions: titled(a.decisions), definitions: titled(a.definitions), definitionNote: a.definitionNote,
    issued: titled(a.canons.issued), cited: titled(a.canons.cited), canonNote: a.canonNote,
  };
}

const palamite = [...feb1347, ...late1347, ...spr1347, ...jul1347, ...apr1368] as Signature[];

/* The 45 records of the 1351 page serve two councils. */
function fromLiveAtlas(year: string): Signer[] {
  return records
    .filter((r) => (r.stance.party === "signed1341") === (year === "1341"))
    .map((r) => ({
      id: r.id, name: /name/.test(r.person.name) ? "Name not given" : r.person.name.replace(/[[\]]/g, ""), see: r.see.name, rank: r.rank, note: r.notes, tier: r.location.tier,
      at: isPlaced(r) ? { lon: r.location.lon, lat: r.location.lat } : null, locator: year === "1341" ? "PG 151, 691; Meyendorff 1964, p. 60" : "PG 151, 761-763",
      sign: r.stance.party === "opponent" ? "opposed" : r.stance.party === "vote" ? "voted" : r.stance.party === "present" ? "present" : "signed",
    }));
}

export const councils: Council[] = (councilRows as CouncilCard[]).map((card) => {
  const claim = (councilClaims as unknown as Claim[]).find((c) => c.entity === card.event)!;
  const signers = card.signatures?.startsWith("PAL:")
    ? fromLiveAtlas(card.signatures.includes("1341") ? "1341" : "1351")
    : palamite.filter((s) => s.event === card.event).map((s): Signer => {
        const p = placeOf(s.place);
        return { id: s.id, name: s.name, see: s.see, rank: s.rank, note: s.note, tier: p.tier, at: p.lat === null ? null : { lon: p.lon!, lat: p.lat }, locator: `${sources.get(s.source)!.short}, ${s.locator}`, sign: card.side === "against" ? "opposed" : s.later ? "later" : "signed" };
      });
  return { ...card, id: card.event, name: nameOf(card.event), claim, time: claim.time!, place: placeOf(claim.place!), signers, acts: actsOf(card.event) };
});
export const councilById = byId(councils);

/* A dot on the map: one town, with everyone who signed or voted from there. */
export interface See extends Point { id: string; /* Its name in a link. */ slug: string; name: string; tier: string; entries: { council: Council; signer: Signer }[] }
export const sees: See[] = [];
for (const council of councils)
  for (const signer of council.signers) {
    if (!signer.at) continue;
    const id = `${signer.at.lat.toFixed(1)},${signer.at.lon.toFixed(1)}`;
    let see = sees.find((s) => s.id === id);
    if (!see) sees.push((see = { ...signer.at, id, slug: "", name: signer.see.replace(/\s*\(.*/, ""), tier: signer.tier!, entries: [] }));
    if (see.name.startsWith("Great Church")) see.name = signer.see;
    see.entries.push({ council, signer });
  }

const slugs = new Set<string>();
for (const see of sees) {
  const base = plain(see.name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "see";
  for (let n = 1; !see.slug; n++) if (!slugs.has(n === 1 ? base : `${base}-${n}`)) see.slug = n === 1 ? base : `${base}-${n}`;
  slugs.add(see.slug);
}

/* What Palamas wrote, in order of date. */
export interface Work extends WorkCard { id: string; name: string; claim: Claim; time: Span }
export const works: Work[] = (workRows as WorkCard[]).map((card) => {
  const claim = (workClaims as unknown as Claim[]).find((c) => c.entity === card.work)!;
  return { ...card, id: card.work, name: nameOf(card.work), claim, time: claim.time! };
});
/* The works that may belong to a moment, the most closely dated first. One dated to a day stays for four months, so that it can be read and a letter is seen to arrive. */
export const worksAt = (t: number) =>
  works.filter((w) => w.time.from <= t && t <= Math.max(w.time.to, w.time.from + 0.35))
    .sort((a, b) => (a.time.to - a.time.from) - (b.time.to - b.time.from) || Number(b.kind === "letter") - Number(a.kind === "letter") || b.time.from - a.time.from);

/* Institutions and ideas, with the people tied to each. */
export interface Tie { id: string; person: string; topic: string; code: string; label: string; inverse: string; claim: Claim; time: Span }
export const ties: Tie[] = (tieClaims as unknown as Claim[]).map((claim) => {
  const r = (relationshipRows as Relationship[]).find((x) => x.id === claim.relationship)!;
  const type = types.get(r.type)!;
  return { id: claim.id, person: r.subject, topic: r.object, code: r.type, label: type.label!, inverse: type.inverse!, claim, time: claim.time! };
});
export interface Topic { id: string; name: string; short: string; kind: TopicCard["kind"]; place: Place | null; since?: number; guides: { name: string; on: string; source: Source }[]; sections: { title: string; claims: Claim[] }[]; works: Work[]; councils: Council[]; ties: Tie[] }
const statements = byId(topicClaims as unknown as Claim[]);
const topicOf = (card: TopicCard): Topic => ({
  id: card.topic, name: nameOf(card.topic), short: card.short, kind: card.kind, since: card.since, place: card.place === null ? null : placeOf(card.place),
  guides: (card.guides ?? []).map(({ name, on, source }) => ({ name, on, source: sources.get(source)! })),
  sections: card.sections.map((s) => ({ title: s.title, claims: s.claims.map((c) => statements.get(c)!) })),
  works: works.filter((w) => card.works.includes(w.id)), councils: councils.filter((c) => card.councils.includes(c.id)), ties: ties.filter((x) => x.topic === card.topic),
});
export const institutions = (institutionRows as TopicCard[]).map(topicOf);
export const ideas = (ideaRows as TopicCard[]).map(topicOf);
export const topicById = byId([...institutions, ...ideas]);

/* The life of Palamas, told in chapters. The first is the short version. */
export interface Chapter { title: string; time?: Span; at?: number; claims: Claim[]; mentions: { name: string; to: Selection }[] }
const told = byId(lifeClaims as unknown as Claim[]);
export const life: Chapter[] = (lifeRows as ChapterCard[]).map(({ title, time, at, claims, mentions }) => ({
  title, time, at, claims: claims.map((c) => told.get(c)!),
  mentions: mentions.map((id) => {
    const type = personById.has(id) ? "person" : councilById.has(id) ? "council" : topicById.get(id)!.kind === "idea" ? "idea" : "institution";
    return { name: councilById.get(id)?.short ?? topicById.get(id)?.short ?? nameOf(id), to: { type, id } };
  }),
}));

/* Which side of an idea a tie stands on. */
export const against = (tie: Tie) => tie.code === "disputed";

/* Search ignores accents and case. */
function plain(s: string) {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
export type Selection = { type: "person" | "council" | "see" | "institution" | "idea"; id: string; /* A work to open in the panel of Palamas. */ work?: string };
export interface Hit extends Selection { name: string; detail: string }
export const KIND: Record<TopicCard["kind"], string> = { patriarchate: "Patriarchate", see: "Bishop's see", assembly: "Governing council", monastery: "Monastery", hermitage: "Settlement of hermits", idea: "Idea" };
const index: Hit[] = [
  ...people.map((p): Hit => ({ type: "person", id: p.id, name: p.name, detail: p.role })),
  ...councils.map((c): Hit => ({ type: "council", id: c.id, name: c.name, detail: c.time.label })),
  ...ideas.map((i): Hit => ({ type: "idea", id: i.id, name: i.name, detail: "Idea" })),
  ...institutions.map((i): Hit => ({ type: "institution", id: i.id, name: i.name, detail: KIND[i.kind] })),
  ...works.map((w): Hit => ({ type: "person", id: PALAMAS, work: w.id, name: w.name, detail: w.time.label })),
  ...sees.map((s): Hit => ({ type: "see", id: s.id, name: s.name, detail: "See or city" })),
];
export function find(query: string): Hit[] {
  const q = plain(query.trim());
  /* A match at the start of a word in the name comes first, and one in the description last. */
  const rank = (h: Hit) => (` ${plain(h.name)}`.includes(` ${q}`) ? 0 : plain(h.name).includes(q) ? 1 : 2);
  return q ? index.filter((h) => plain(`${h.name} ${h.detail}`).includes(q)).sort((a, b) => rank(a) - rank(b)).slice(0, 8) : [];
}
