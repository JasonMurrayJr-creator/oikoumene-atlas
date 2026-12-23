import placeRows from "../data/places.json";
import entityRows from "../data/entities.json";
import peopleRows from "../data/people.json";
import sourceRows from "../data/sources.json";
import disputeRows from "../data/disputes.json";
import typeRows from "../data/relationship-types.json";
import relationshipRows from "../data/relationships.json";
import athanasiusPlaces from "../data/athanasius/places.json";
import maximusPlaces from "../data/maximus/places.json";
import athanasiusEntities from "../data/athanasius/entities.json";
import maximusEntities from "../data/maximus/entities.json";
import athanasiusPeople from "../data/athanasius/people.json";
import maximusPeople from "../data/maximus/people.json";
import athanasiusSources from "../data/athanasius/sources.json";
import maximusSources from "../data/maximus/sources.json";
import athanasiusDisputes from "../data/athanasius/disputes.json";
import maximusDisputes from "../data/maximus/disputes.json";
import athanasiusTypes from "../data/athanasius/relationship-types.json";
import athanasiusRelationships from "../data/athanasius/relationships.json";
import maximusRelationships from "../data/maximus/relationships.json";
import { playback } from "./playback";
import { standings } from "./standing";
import { isOn, type Span } from "./time";
import type { Chapter as ChapterCard, Claim, CouncilActs, CouncilCard, Dispute, Entity, Exile as ExileRow, PersonCard, Place as PlaceRow, Relationship, RelationshipType, Source, TopicCard, WorkCard } from "./schema";

/* Everything the map holds, gathered around one saint at a time. A study is that saint's people, councils,
   writings and road. All studies share the same places, sources and kinds of link, and the same map. */

export { isOn, type Span } from "./time";
export type Kind = NonNullable<RelationshipType["kind"]>;
export type Point = { lon: number; lat: number };

/* Where the timeline can begin: the year at its left edge, and the moment play starts from. */
export interface Beginning { id: string; label: string; from: number; at: number }

export const kinds: { id: Kind; label: string }[] = [
  { id: "teacher", label: "Teachers and elders" },
  { id: "ally", label: "Allies" },
  { id: "opponent", label: "Opponents" },
  { id: "patron", label: "Rulers and patrons" },
  { id: "family", label: "Family" },
];

const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));
/* A place known only as a region stands at the middle of it. The map draws the region, never the point. */
export type Place = PlaceRow;
const places = byId(([...placeRows, ...athanasiusPlaces, ...maximusPlaces] as PlaceRow[]).map((p): Place => (p.region ? { ...p, lat: p.region.lat, lon: p.region.lon } : p)));
const entities = byId([...entityRows, ...athanasiusEntities, ...maximusEntities] as Entity[]);
export const sources = byId([...sourceRows, ...athanasiusSources, ...maximusSources] as Source[]);
export const disputes = byId([...disputeRows, ...athanasiusDisputes, ...maximusDisputes] as Dispute[]);
const types = new Map(([...typeRows, ...athanasiusTypes] as RelationshipType[]).map((t) => [t.code, t]));
const relationships = [...relationshipRows, ...athanasiusRelationships, ...maximusRelationships] as Relationship[];
const cards = [...peopleRows, ...athanasiusPeople, ...maximusPeople] as PersonCard[];

export const nameOf = (id: string) => entities.get(id)?.name ?? id;
export const placeOf = (id: string) => places.get(id)!;

export interface Stay { claim: Claim; place: Place; time: Span }
export interface Link { id: string; from: string; to: string; kind: Kind; label: string; inverse: string; claim: Claim; time: Span }

/* A small round face for the map, and the whole picture for the panel. */
const pictures = import.meta.glob<string>("./portraits/*.webp", { eager: true, query: "?url", import: "default" });
export interface Portrait { face: string; full: string; note: string }
const portraitOf = ({ person, portrait }: PersonCard): Portrait | undefined => {
  const file = `./portraits/${person.replace("person:", "")}`;
  return portrait ? { face: pictures[`${file}-face.webp`]!, full: pictures[`${file}.webp`]!, note: portrait } : undefined;
};

export interface Person extends Omit<PersonCard, "portrait"> { id: string; name: string; portrait?: Portrait; stays: Stay[]; home: Stay; links: Link[] }

const overlap = (a: Span, b: Span) => Math.min(a.to, b.to) - Math.max(a.from, b.from);

export interface Signer { id: string; name: string; see: string; at: Point | null; tier: string | null; note: string | null; rank: string; locator: string; sign: "signed" | "later" | "voted" | "present" | "opposed" | "refused" }
export interface Titled { name: string; claim: Claim }
/* What happened at a council, what it decided and taught, and the canons it issued or relied on. */
export interface Acts { synopsis: Claim[]; decisions: Titled[]; definitions: Titled[]; definitionNote: string | null; issued: Titled[]; cited: Titled[]; canonNote: string | null }
export interface Council extends CouncilCard { id: string; name: string; claim: Claim; time: Span; place: Place; signers: Signer[]; acts: Acts }
/* A dot on the map: one town, with everyone who signed or voted from there. */
export interface See extends Point { id: string; /* Its name in a link. */ slug: string; name: string; tier: string; entries: { council: Council; signer: Signer }[] }
export interface Work extends WorkCard { id: string; name: string; claim: Claim; time: Span }
/* Institutions and ideas, with the people tied to each. */
export interface Tie { id: string; person: string; topic: string; code: string; label: string; inverse: string; claim: Claim; time: Span }
export interface Topic { id: string; name: string; short: string; kind: TopicCard["kind"]; place: Place | null; since?: number; guides: { name: string; on: string; source: Source }[]; sections: { title: string; claims: Claim[] }[]; works: Work[]; councils: Council[]; ties: Tie[] }
export interface Chapter { title: string; time?: Span; at?: number; claims: Claim[]; mentions: { name: string; to: Selection }[] }
export interface Exile extends Omit<ExileRow, "claim"> { claim: Claim; time: Span }
/* A question the sources leave open, with every reading of it. */
export interface Question extends Dispute { readings: Claim[] }
export type Selection = { type: "person" | "council" | "see" | "institution" | "idea"; id: string; /* A work to open in the panel of the saint. */ work?: string };
export interface Hit extends Selection { name: string; detail: string }

/* What a study brings: its records, and the words and views that belong to it. */
export interface StudyInput {
  /* Its name in a link. */
  id: string;
  self: string;
  words: {
    /* As in "opposed Palamas", at the head of the panel, and under the medallion. */
    name: string; title: string; medallion: string;
    heading: string; intro: string;
    sides: { for: string; against: string }; key: { for: string; against: string }; opposed: string;
    /* What the card says once the road has ended. */
    after: { when: string; text: string };
    home: string;
  };
  initials: Record<string, string>;
  short: Record<string, string>;
  years: { first: number; last: number; ticks: number[]; beginnings: Beginning[] };
  /* Years that pass in a second of play. */
  pace: number;
  home: [west: number, south: number, east: number, north: number];
  homeZoom: number;
  /* His road is too long for one view, so the map moves with him. */
  follow?: boolean;
  mapNames: { text: string; at: number[]; sea?: boolean }[];
  route: string[];
  works: unknown[]; councils: unknown[]; acts: unknown[]; institutions: unknown[]; ideas: unknown[]; life: unknown[]; exiles: unknown[];
  claims: { stays: unknown[]; links: unknown[]; ties: unknown[]; councils: unknown[]; acts: unknown[]; works: unknown[]; topics: unknown[]; life: unknown[]; person: unknown[] };
  signers: (card: CouncilCard) => Signer[];
}
export type Study = ReturnType<typeof createStudy>;

/* Which side of an idea a tie stands on. */
export const against = (tie: Tie) => tie.code === "disputed";

/* Search ignores accents and case. */
function plain(s: string) {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
/* What an institution or idea is called in the panel and in search. */
export const KIND: Record<TopicCard["kind"], string> = { patriarchate: "Patriarchate", see: "Bishop's see", assembly: "Governing council", monastery: "Monastery", hermitage: "Settlement of hermits", idea: "Idea" };

export function createStudy(input: StudyInput) {
  const { self, years } = input;
  const claimsOf = (rows: unknown[]) => rows as Claim[];
  const stays: Stay[] = claimsOf(input.claims.stays).map((claim) => ({ claim, place: placeOf(claim.place!), time: claim.time! }));

  /* The stays the map draws, in order. The other reading of a disputed stay is only in the panel. */
  const route: Stay[] = input.route.map((id) => stays.find((s) => s.claim.id === id)!);
  const alternatives: Stay[] = stays.filter((s) => s.claim.entity === self && !route.includes(s));

  /* A relationship has one claim for each stretch of time in which it was different, so it can give more than one link. */
  const links: Link[] = relationships.flatMap((r) => {
    const type = types.get(r.type)!;
    const { kind } = type;
    return !kind ? [] : claimsOf(input.claims.links).filter((c) => c.relationship === r.id)
      .map((claim) => ({ id: claim.id, from: r.subject, to: r.object, kind, label: type.label!, inverse: type.inverse!, claim, time: claim.time! }));
  });

  const people: Person[] = cards.filter((c) => stays.some((s) => s.claim.entity === c.person)).map((card) => {
    const own = stays.filter((s) => s.claim.entity === card.person);
    const mine = links.filter((l) => l.from === card.person || l.to === card.person);
    const withSelf = mine.filter((l) => l.from === self || l.to === self);
    /* With all years shown, a person stands where they were for most of their link with the saint. */
    const shared = (s: Stay) => Math.max(...withSelf.map((l) => overlap(l.time, s.time)), -99);
    const home = card.person === self ? route.at(-1)! : own.reduce((a, b) => (shared(b) > shared(a) ? b : a));
    return { ...card, id: card.person, name: nameOf(card.person), portrait: portraitOf(card), stays: card.person === self ? route : own, home, links: mine };
  });
  const personById = byId(people);

  const stated = byId(claimsOf(input.claims.acts));
  function actsOf(event: string): Acts {
    const a = (input.acts as CouncilActs[]).find((x) => x.event === event)!;
    const titled = (rows: { name: string; claim: string }[]) => rows.map((r) => ({ name: r.name, claim: stated.get(r.claim)! }));
    return {
      synopsis: a.synopsis.map((c) => stated.get(c)!), decisions: titled(a.decisions), definitions: titled(a.definitions), definitionNote: a.definitionNote,
      issued: titled(a.canons.issued), cited: titled(a.canons.cited), canonNote: a.canonNote,
    };
  }

  const councils: Council[] = (input.councils as CouncilCard[]).map((card) => {
    const claim = claimsOf(input.claims.councils).find((c) => c.entity === card.event)!;
    const signers = input.signers(card);
    return { ...card, id: card.event, name: nameOf(card.event), claim, time: claim.time!, place: placeOf(claim.place!), signers, acts: actsOf(card.event) };
  });
  const councilById = byId(councils);

  const sees: See[] = [];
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

  /* What the saint wrote, in order of date. */
  const works: Work[] = (input.works as WorkCard[]).map((card) => {
    const claim = claimsOf(input.claims.works).find((c) => c.entity === card.work)!;
    return { ...card, id: card.work, name: nameOf(card.work), claim, time: claim.time! };
  });
  /* The works that may belong to a moment, the most closely dated first. One dated to a day stays for four months, so that it can be read and a letter is seen to arrive. */
  const SEEN = 0.35;
  const worksAt = (t: number) =>
    works.filter((w) => w.time.from <= t && t <= Math.max(w.time.to, w.time.from + SEEN))
      .sort((a, b) => (a.time.to - a.time.from) - (b.time.to - b.time.from) || Number(b.kind === "letter") - Number(a.kind === "letter") || b.time.from - a.time.from);

  const ties: Tie[] = claimsOf(input.claims.ties).map((claim) => {
    const r = relationships.find((x) => x.id === claim.relationship)!;
    const type = types.get(r.type)!;
    return { id: claim.id, person: r.subject, topic: r.object, code: r.type, label: type.label!, inverse: type.inverse!, claim, time: claim.time! };
  });
  const statements = byId(claimsOf(input.claims.topics));
  const topicOf = (card: TopicCard): Topic => ({
    id: card.topic, name: nameOf(card.topic), short: card.short, kind: card.kind, since: card.since, place: card.place === null ? null : placeOf(card.place),
    guides: (card.guides ?? []).map(({ name, on, source }) => ({ name, on, source: sources.get(source)! })),
    sections: card.sections.map((s) => ({ title: s.title, claims: s.claims.map((c) => statements.get(c)!) })),
    works: works.filter((w) => card.works.includes(w.id)), councils: councils.filter((c) => card.councils.includes(c.id)), ties: ties.filter((x) => x.topic === card.topic),
  });
  const institutions = (input.institutions as TopicCard[]).map(topicOf);
  const ideas = (input.ideas as TopicCard[]).map(topicOf);
  const topicById = byId([...institutions, ...ideas]);

  /* The life of the saint, told in chapters. The first is the short version. */
  const told = byId(claimsOf(input.claims.life));
  const life: Chapter[] = (input.life as ChapterCard[]).map(({ title, time, at, claims, mentions }) => ({
    title, time, at, claims: claims.map((c) => told.get(c)!),
    mentions: mentions.map((id) => {
      const type = personById.has(id) ? "person" : councilById.has(id) ? "council" : topicById.get(id)!.kind === "idea" ? "idea" : "institution";
      return { name: councilById.get(id)?.short ?? topicById.get(id)?.short ?? nameOf(id), to: { type, id } };
    }),
  }));

  const index: Hit[] = [
    ...people.map((p): Hit => ({ type: "person", id: p.id, name: p.name, detail: p.role })),
    ...councils.map((c): Hit => ({ type: "council", id: c.id, name: c.name, detail: c.time.label })),
    ...ideas.map((i): Hit => ({ type: "idea", id: i.id, name: i.name, detail: "Idea" })),
    ...institutions.map((i): Hit => ({ type: "institution", id: i.id, name: i.name, detail: KIND[i.kind] })),
    ...works.map((w): Hit => ({ type: "person", id: self, work: w.id, name: w.name, detail: w.time.label })),
    ...sees.map((s): Hit => ({ type: "see", id: s.id, name: s.name, detail: "See or city" })),
  ];

  const exiles: Exile[] = (input.exiles as ExileRow[]).map((e) => { const claim = claimsOf(input.claims.person).find((c) => c.id === e.claim)!; return { ...e, claim, time: claim.time! }; });
  /* Every reading stands beside its rivals, whether it is a place, a date or a judgement. */
  const everything = [...stays.map((s) => s.claim), ...links.map((l) => l.claim), ...claimsOf(input.claims.councils), ...claimsOf(input.claims.works), ...claimsOf(input.claims.person)];
  const questions: Question[] = [...disputes.values()].map((d) => ({ ...d, readings: everything.filter((c) => c.dispute === d.id).sort((a, b) => Number(!!b.preferred) - Number(!!a.preferred)) })).filter((q) => q.readings.length);

  const { stepsOf, standing, turned } = standings(self, links);
  const play = playback(route, councils, years, input.pace);
  /* How long an event stays fresh, against a study that plays a month a second. */
  const linger = input.pace * 12;
  /* Where they are at a moment. The saint goes by the road, and is always on the map. */
  const stayAt = (p: Person, t: number | null) => (t === null ? p.home : p.stays.find((s) => isOn(s.time, t)));
  return {
    id: input.id, self, words: input.words, years, home: input.home, homeZoom: input.homeZoom, follow: input.follow ?? false, mapNames: input.mapNames, initials: input.initials, short: input.short,
    route, alternatives, links, people, personById, councils, councilById, sees, works, worksAt, ties, institutions, ideas, topicById, life, exiles, questions, index,
    stayAt, stepsOf, standing, turned, linger, play,
  };
}

/* Search covers every study. */
export function search(studies: Study[], query: string): (Hit & { study: Study })[] {
  const q = plain(query.trim());
  /* A match at the start of a word in the name comes first, and one in the description last. */
  const rank = (h: Hit) => (` ${plain(h.name)}`.includes(` ${q}`) ? 0 : plain(h.name).includes(q) ? 1 : 2);
  return q ? studies.flatMap((study) => study.index.map((h) => ({ ...h, study }))).filter((h) => plain(`${h.name} ${h.detail}`).includes(q)).sort((a, b) => rank(a) - rank(b)).slice(0, 9) : [];
}
