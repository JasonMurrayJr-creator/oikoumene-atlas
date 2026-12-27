import { z } from "zod";

/* The five record families of MASTER_ROAD_CHARTER.md, section 18, with the rules
   that were tested in the Phase 1C.1 data model, version 0.3. */

const id = (prefix: string) => z.string().regex(new RegExp(`^${prefix}:[A-Za-z0-9._-]+$`));

export const Entity = z.strictObject({
  id: z.string().regex(/^[a-z_]+:[A-Za-z0-9._-]+$/),
  category: z.enum(["person", "place", "institution", "ecclesiastical_unit", "event", "work", "manuscript", "community", "tradition", "concept"]),
  subtype: z.string().optional(),
  name: z.string().min(1),
});

export const Source = z.strictObject({
  id: id("source"),
  kind: z.enum(["primary", "critical_edition", "translation", "scholarship", "reference"]),
  short: z.string().min(1),
  citation: z.string().min(1),
});

export const RelationshipType = z.strictObject({
  code: z.string(),
  definition: z.string().min(1),
  subject: z.array(z.string()).min(1),
  object: z.array(z.string()).min(1),
  /* How the map draws it, and its wording read from each end. */
  kind: z.enum(["teacher", "ally", "opponent", "patron", "family"]).optional(),
  label: z.string().min(1).optional(),
  inverse: z.string().min(1).optional(),
});

export const Relationship = z.strictObject({ id: id("rel"), subject: z.string(), type: z.string(), object: z.string() });

export const Dispute = z.strictObject({ id: id("dispute"), title: z.string().min(1), summary: z.string().min(1) });

export const PersonLink = z.strictObject({ attestation: z.string(), person: id("person"), basis: z.string().min(1) });

const Year = z.number().int().nullable().optional();

export const ClaimDate = z
  .strictObject({
    startEarliest: Year,
    startLatest: Year,
    endEarliest: Year,
    endLatest: Year,
    approximate: z.boolean().optional(),
    monthDay: z.string().regex(/^\d{2}(-\d{2})?$/).optional(),
    calendar: z.enum(["julian", "gregorian"]).optional(),
  })
  .refine((d) => d.startEarliest == null || d.startLatest == null || d.startEarliest <= d.startLatest, "the start range is reversed")
  .refine((d) => d.endEarliest == null || d.endLatest == null || d.endEarliest <= d.endLatest, "the end range is reversed")
  .refine((d) => d.startEarliest == null || d.endLatest == null || d.startEarliest <= d.endLatest, "the end comes before the start")
  .refine((d) => !d.monthDay || (d.calendar && d.startEarliest != null && d.startEarliest === d.startLatest), "a day needs a calendar and one exact year");

/* A position on the timeline in decimal years. The label carries the real wording:
   the numbers only place the bar, and never claim more precision than the label. */
export const TimeSpan = z
  .strictObject({ from: z.number(), to: z.number(), label: z.string().min(1) })
  .refine((t) => t.from <= t.to, "the time span is reversed");

/* How a source leads to a year, for the diagram. Positions are decimal years. */
const Reckoning = z.strictObject({
  label: z.string(),
  detail: z.string(),
  from: z.number(),
  to: z.number(),
  year: z.number().int(),
  style: z.enum(["year", "before", "interval"]),
});

export const Evidence = z
  .strictObject({
    source: id("source"),
    locator: z.string().min(1).nullable(),
    role: z.enum(["supports", "challenges", "contextualizes"]),
    access: z.enum(["read", "cited_via", "catalogue_only", "legacy_unchecked"]),
    via: z.strictObject({ source: id("source"), locator: z.string().min(1) }).optional(),
    says: z.string().min(1),
    reckoning: Reckoning.optional(),
  })
  .refine((e) => (e.access === "cited_via") === (e.via !== undefined), "a second-hand citation must name the book it came through")
  .refine((e) => e.access !== "read" || e.locator !== null, "a source marked as read needs a page or section");

const approved = (s: string) => s === "approved" || s === "published";

export const Claim = z
  .strictObject({
    id: id("claim"),
    entity: z.string().optional(),
    attribute: z.enum(["died_on", "stayed_at", "associated_with", "took_place", "written", "described"]).optional(),
    relationship: id("rel").optional(),
    place: id("place").optional(),
    time: TimeSpan.optional(),
    date: ClaimDate.optional(),
    interpretation: z.string().min(1).nullable(),
    assessment: z.enum(["attested", "strongly_supported", "inferred", "disputed", "uncertain", "unverified"]),
    dispute: id("dispute").optional(),
    /* For a link with the saint a study follows: how the person stood to him in that time, and after it where that is known. */
    stance: z.strictObject({ now: z.string().min(1).max(48), after: z.string().min(1).max(56).optional() }).optional(),
    preferred: z.boolean().optional(),
    status: z.enum(["candidate", "under_review", "approved", "published", "withdrawn"]),
    approvedBy: z.string().min(1).optional(),
    approvedOn: z.iso.date().optional(),
    evidence: z.array(Evidence),
  })
  .refine((c) => (c.entity === undefined) !== (c.relationship === undefined), "a claim is about one entity or one relationship")
  .refine((c) => (c.entity === undefined) === (c.attribute === undefined), "a claim about an entity needs an attribute")
  .refine((c) => c.attribute !== "died_on" || c.date?.startEarliest != null || c.date?.startLatest != null, "this attribute needs a date")
  .refine((c) => !c.attribute || c.attribute === "died_on" || c.attribute === "written" || c.attribute === "described" || (c.place && c.time), "a claim about being somewhere needs a place and a time")
  .refine((c) => c.attribute !== "written" || c.time, "a claim about writing needs a time")
  .refine((c) => c.attribute !== "described" || c.evidence.length, "a statement needs a source")
  .refine((c) => (c.assessment === "disputed") === (c.dispute !== undefined), "disputed claims, and only those, belong to a dispute")
  .refine((c) => !c.preferred || (c.dispute && c.interpretation), "a preferred claim needs a dispute and written reasoning")
  .refine((c) => c.assessment !== "inferred" || c.interpretation, "an inferred claim needs written reasoning")
  .refine((c) => !approved(c.status) || c.assessment !== "unverified", "an unverified claim cannot be approved")
  .refine((c) => !approved(c.status) || (c.approvedBy && c.approvedOn), "an approved claim needs a name and a date")
  .superRefine((c, ctx) => {
    if (!approved(c.status)) return;
    const usable = c.evidence.filter((e) => e.role === "supports" && (e.access === "read" || e.access === "cited_via"));
    if (!usable.length) ctx.addIssue("an approved claim needs a supporting source that was read");
    else if (c.assessment === "attested" && !usable.some((e) => e.access === "read")) ctx.addIssue("an attested claim needs a source that was opened directly");
    else if (c.assessment === "strongly_supported" && new Set(usable.map((e) => e.source)).size < 2) ctx.addIssue("a strongly supported claim needs two sources");
  });

/* A place with no coordinates stays in the data and off the map, unless a region says roughly where it was.
   The map then draws a soft circle of that size, and never a point. */
export const Place = z
  .strictObject({
    id: id("place"),
    name: z.string().min(1),
    modern: z.string().nullable(),
    lat: z.number().min(-90).max(90).nullable(),
    lon: z.number().min(-180).max(180).nullable(),
    tier: z.enum(["A", "B", "C"]).nullable(),
    pleiades: z.string().nullable(),
    basis: z.string().min(1),
    region: z.strictObject({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180), km: z.number().positive() }).optional(),
  })
  .refine((p) => !p.region || p.lat === null, "a region stands in for a place with no coordinates")
  .refine((p) => (p.lat === null) === (p.lon === null) && (p.lat === null) === (p.tier === null), "coordinates and tier go together");

/* `saint` says in which calendar the person is venerated. The name then carries "St.", and only then.
   `portrait` says what the likeness rests on. The picture is in src/portraits, under the person's own name. */
export const PersonCard = z.strictObject({ person: id("person"), saint: z.string().min(1).optional(), years: z.string().min(1), role: z.string().min(1), portrait: z.string().min(1).optional() });

/* Something the saint of a study wrote. `person` and `place` say who it went to and where, when the map knows them. */
export const WorkCard = z
  .strictObject({
    work: id("work"),
    kind: z.enum(["treatise", "letter", "homily", "prayer", "life", "confession"]),
    to: z.string().min(1).nullable(),
    person: id("person").nullable(),
    place: id("place").nullable(),
    /* Only where a source names the place it was sent from. */
    sentFrom: id("place").optional(),
    about: z.string().min(1),
  })
  .refine((w) => w.kind !== "letter" || w.to, "a letter needs a recipient, even an unknown one");

/* An institution or an idea. Everything its panel says is a claim with a source, grouped under headings.
   A city, its see and a patriarchate are separate entities, so an institution only stands at a place. */
export const TopicCard = z
  .strictObject({
    topic: z.string(),
    kind: z.enum(["patriarchate", "see", "assembly", "monastery", "hermitage", "idea"]),
    short: z.string().min(1),
    place: id("place").nullable(),
    /* The year it was founded, when that falls after 1295. The map shows it from then on. */
    since: z.number().optional(),
    /* The scholars an idea panel follows first, each with the work to read and what it is best on. */
    guides: z.array(z.strictObject({ name: z.string().min(1), source: id("source"), on: z.string().min(1) })).min(1).optional(),
    sections: z.array(z.strictObject({ title: z.string().min(1), claims: z.array(id("claim")).min(1) })).min(1),
    works: z.array(id("work")),
    councils: z.array(id("event")),
  })
  .refine((t) => (t.kind === "idea") === (t.place === null), "an institution needs a place, and an idea has none")
  .refine((t) => (t.kind === "idea") === (t.guides !== undefined), "an idea names the scholars it follows, and an institution does not");

/* Something that ties two saints of the atlas to each other, with the ideas of either one that it touches. */
export const SaintLink = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  saints: z.tuple([id("person"), id("person")]).refine(([a, b]) => a !== b, "a saint cannot be linked to himself"),
  title: z.string().min(1),
  claims: z.array(id("claim")).min(1),
  topics: z.array(id("concept")),
});

/* A chapter in the life of a saint. Each paragraph is a claim with a source. */
export const Chapter = z
  .strictObject({
    title: z.string().min(1),
    time: TimeSpan.optional(),
    /* The moment "Show on the map" goes to. */
    at: z.number().optional(),
    claims: z.array(id("claim")).min(1),
    /* People, councils, institutions and ideas the reader can go to from here. */
    mentions: z.array(z.string()),
  })
  .refine((c) => (c.time === undefined) === (c.at === undefined), "a chapter with dates needs a moment to show")
  .refine((c) => !c.time || (c.time.from <= c.at! && c.at! <= c.time.to), "the moment to show falls outside the chapter");

/* A time a bishop was kept out of his church, and who sent him away. */
export const Exile = z.strictObject({ name: z.string().min(1), by: id("person"), where: z.string().min(1), claim: id("claim") });

/* `side` is the side the council took toward the saint of the study it belongs to. */
export const CouncilCard = z.strictObject({
  event: id("event"),
  short: z.string().min(1),
  side: z.enum(["for", "against"]),
  presided: z.string().min(1),
  outcome: z.string().min(1),
  /* A file in attestations/palamite, "PAL:" and a year for the records of the 1351 page, or "atlas:" and one of the council files, with a party where the file holds two. */
  signatures: z.string().nullable(),
  signatureNote: z.string().nullable(),
});

/* What a council did, for any council of any century. Every line is a claim with a source.
   A council with no definitions or canons must say why, so that a gap is never mistaken for an oversight. */
const Titled = z.strictObject({ name: z.string().min(1), claim: id("claim") });
/* How a council was received. Each episode says what happened, then how each side told it, and whose voice each account is. */
const Reception = z.strictObject({
  title: z.string().min(1),
  lead: z.string().min(1),
  episodes: z.array(z.strictObject({
    name: z.string().min(1),
    when: z.string().min(1),
    accounts: z.array(z.strictObject({ voice: z.enum(["agreed", "upheld", "refused", "historians"]), claim: id("claim") })).min(1),
  }).refine((e) => ["upheld", "refused"].every((v) => e.accounts.some((a) => a.voice === v)), "an episode needs the account of both sides")).min(1),
});
export const CouncilActs = z
  .strictObject({
    event: id("event"),
    synopsis: z.array(id("claim")).min(1),
    decisions: z.array(Titled).min(1),
    definitions: z.array(Titled),
    definitionNote: z.string().min(1).nullable(),
    /* `issued` are the council's own canons. `cited` are older ones it relied on. */
    canons: z.strictObject({ issued: z.array(Titled), cited: z.array(Titled) }),
    canonNote: z.string().min(1).nullable(),
    reception: Reception.optional(),
  })
  .refine((a) => a.definitions.length || a.definitionNote, "a council with no definitions needs a note saying why")
  .refine((a) => a.canons.issued.length || a.canonNote, "a council that issued no canons needs a note saying so");

export const Signature = z.strictObject({
  id: z.string().min(1),
  event: id("event"),
  name: z.string().min(1),
  see: z.string().min(1),
  place: id("place"),
  rank: z.string().min(1),
  note: z.string().nullable(),
  /* The name was added to the document after the council itself. */
  later: z.literal(true).optional(),
  source: id("source"),
  locator: z.string().min(1),
});

/* The fields the pages rely on. The converter, not this schema, guards against unknown fields. */
const text = z.string().nullable().optional();
export const CouncilRecord = z.looseObject({
  id: z.string().min(1),
  person: z.looseObject({ name: z.string().nullable(), name_original: text }),
  see: z.looseObject({ name: z.string().min(1), variants: z.union([text, z.array(z.string())]), province: text, region: text }),
  location: z.looseObject({
    lon: z.number().min(-180).max(180),
    lat: z.number().min(-90).max(90),
    tier: z.enum(["A", "B", "C"]),
    tier_label: z.string(),
    pleiades_id: text,
    barrington_ref: text,
    modern_locality: text,
    modern_country: text,
  }),
  place: z.string().min(1),
  rank: text,
  council_role: text,
  notes: text,
  primary_language: text,
});

/* A correction may take a see off the map, so both coordinates can be empty, but never one alone. */
export const CorrectedRecord = CouncilRecord.extend({
  location: CouncilRecord.shape.location.extend({
    lon: CouncilRecord.shape.location.shape.lon.nullable(),
    lat: CouncilRecord.shape.location.shape.lat.nullable(),
  }).refine((at) => (at.lat === null) === (at.lon === null), "one coordinate is missing"),
});

export const Correction = z.strictObject({
  record: z.string().min(1),
  why: z.string().min(1),
  source: z.string().min(1),
  locator: z.string().min(1),
  set: z.record(z.string(), z.unknown()),
});

export type Entity = z.infer<typeof Entity>;
export type Source = z.infer<typeof Source>;
export type Relationship = z.infer<typeof Relationship>;
export type RelationshipType = z.infer<typeof RelationshipType>;
export type Dispute = z.infer<typeof Dispute>;
export type Evidence = z.infer<typeof Evidence>;
export type Claim = z.infer<typeof Claim>;
export type PersonLink = z.infer<typeof PersonLink>;
export type Place = z.infer<typeof Place>;
export type PersonCard = z.infer<typeof PersonCard>;
export type WorkCard = z.infer<typeof WorkCard>;
export type TopicCard = z.infer<typeof TopicCard>;
export type SaintLinkCard = z.infer<typeof SaintLink>;
export type Chapter = z.infer<typeof Chapter>;
export type CouncilCard = z.infer<typeof CouncilCard>;
export type Exile = z.infer<typeof Exile>;
export type CouncilActs = z.infer<typeof CouncilActs>;
export type Signature = z.infer<typeof Signature>;

/* One saint, and everything the map holds around them. */
export interface StudyRows {
  self: string;
  name: string;
  councils: unknown[];
  life: unknown[];
  exiles: unknown[];
  route: string[];
}

export interface Dataset {
  entities: unknown[];
  sources: unknown[];
  relationshipTypes: unknown[];
  relationships: unknown[];
  disputes: unknown[];
  claims: unknown[];
  personLinks: unknown[];
  recordIds: Set<string>;
  places: unknown[];
  people: unknown[];
  acts: unknown[];
  works: unknown[];
  topics: unknown[];
  signatures: unknown[];
  saintLinks: unknown[];
  studies: StudyRows[];
}

/* Returns every problem found; an empty list means the data is sound. */
export function check(data: Dataset): string[] {
  const problems: string[] = [];
  function read<T>(family: string, schema: z.ZodType<T>, rows: unknown[], key: (row: T) => string): T[] {
    const good: T[] = [];
    const seen = new Set<string>();
    rows.forEach((row, i) => {
      const result = schema.safeParse(row);
      const name = (row as { id?: string })?.id ?? `${family} ${i + 1}`;
      if (!result.success) {
        for (const issue of result.error.issues) problems.push(`${name}: ${[...issue.path, issue.message].join(" ")}`);
        return;
      }
      const k = key(result.data);
      if (seen.has(k)) problems.push(`${name}: entered twice`);
      seen.add(k);
      good.push(result.data);
    });
    return good;
  }

  const entities = read("entity", Entity, data.entities, (e) => e.id);
  const sources = read("source", Source, data.sources, (s) => s.id);
  const types = read("relationship type", RelationshipType, data.relationshipTypes, (t) => t.code);
  const relationships = read("relationship", Relationship, data.relationships, (r) => `${r.subject} ${r.type} ${r.object}`);
  const disputes = read("dispute", Dispute, data.disputes, (d) => d.id);
  const claims = read("claim", Claim, data.claims, (c) => c.id);
  const links = read("person link", PersonLink, data.personLinks, (l) => l.attestation);

  const places = read("place", Place, data.places, (p) => p.id);
  const people = read("person card", PersonCard, data.people, (p) => p.person);
  const councils = read("council card", CouncilCard, data.studies.flatMap((s) => s.councils), (c) => c.event);
  const acts = read("council acts", CouncilActs, data.acts, (a) => a.event);
  const works = read("work card", WorkCard, data.works, (w) => w.work);
  const topics = read("topic card", TopicCard, data.topics, (t) => t.topic);
  const signatures = read("signature", Signature, data.signatures, (s) => s.id);

  const category = new Map<string, string>(entities.map((e) => [e.id, e.category]));
  const has = (rows: { id: string }[], wanted: string) => rows.some((r) => r.id === wanted);

  for (const r of relationships) {
    const type = types.find((t) => t.code === r.type);
    const s = category.get(r.subject);
    const o = category.get(r.object);
    if (!type) problems.push(`${r.id}: unknown relationship type ${r.type}`);
    else if (!s || !o) problems.push(`${r.id}: points to an entity that does not exist`);
    else if (!type.subject.includes(s) || !type.object.includes(o)) problems.push(`${r.id}: ${r.type} does not allow ${s} to ${o}`);
  }
  for (const c of claims) {
    if (c.entity && !category.has(c.entity)) problems.push(`${c.id}: unknown entity ${c.entity}`);
    if (c.relationship && !has(relationships, c.relationship)) problems.push(`${c.id}: unknown relationship ${c.relationship}`);
    if (c.place && !has(places, c.place)) problems.push(`${c.id}: unknown place ${c.place}`);
    if (c.dispute && !has(disputes, c.dispute)) problems.push(`${c.id}: unknown dispute ${c.dispute}`);
    for (const e of c.evidence)
      for (const s of [e.source, e.via?.source])
        if (s && !has(sources, s)) problems.push(`${c.id}: unknown source ${s}`);
  }
  /* Every link between a person and the saint of a study says how they stood to that saint, and nobody is for and against at once. */
  const stances = claims.flatMap((c) => {
    const r = relationships.find((x) => x.id === c.relationship);
    const kind = types.find((t) => t.code === r?.type)?.kind;
    const saint = data.studies.find((s) => r?.object === s.self || r?.subject === s.self);
    const due = !!saint && !!kind;
    if (due !== (c.stance !== undefined)) problems.push(`${c.id}: ${due ? `needs a line on how they stood to ${saint.name}` : "only a link with the saint of a study has a stance"}`);
    if (due && !c.time) problems.push(`${c.id}: a link with ${saint.name} needs a time`);
    return due && c.time ? [{ id: c.id, saint, person: r!.object === saint.self ? r!.subject : r!.object, against: kind === "opponent", time: c.time }] : [];
  });
  for (const a of stances)
    for (const b of stances)
      if (a.saint === b.saint && a.person === b.person && a.against && !b.against && a.time.from <= b.time.to && b.time.from <= a.time.to) problems.push(`${a.id}: stands against ${a.saint.name} while ${b.id} stands with him`);
  for (const d of disputes) {
    const inside = claims.filter((c) => c.dispute === d.id);
    if (inside.filter((c) => c.preferred).length > 1) problems.push(`${d.id}: more than one preferred claim`);
  }
  for (const l of links) {
    if (!data.recordIds.has(l.attestation)) problems.push(`person link: no council record ${l.attestation}`);
    if (category.get(l.person) !== "person") problems.push(`person link ${l.attestation}: ${l.person} is not a person`);
  }
  for (const p of people) if (category.get(p.person) !== "person") problems.push(`person card: ${p.person} is not a person`);
  const titled = new Set(entities.filter((e) => /(^|^Pope )St\. /.test(e.name)).map((e) => e.id));
  for (const p of people) if (titled.has(p.person) !== (p.saint !== undefined)) problems.push(`person card: ${p.person} ${p.saint ? "is venerated and needs" : "has no calendar given for the"} "St." in the name`);
  for (const c of councils) {
    if (category.get(c.event) !== "event") problems.push(`council card: ${c.event} is not an event`);
    if (!claims.some((x) => x.entity === c.event && x.attribute === "took_place")) problems.push(`${c.event}: no claim says where and when it met`);
  }
  for (const c of councils) if (!acts.some((a) => a.event === c.event)) problems.push(`${c.event}: nothing says what it did`);
  for (const a of acts) {
    if (!claims.some((c) => c.entity === a.event && c.attribute === "took_place")) problems.push(`council acts: unknown council ${a.event}`);
    for (const c of [...a.synopsis, ...[...a.decisions, ...a.definitions, ...a.canons.issued, ...a.canons.cited].map((x) => x.claim), ...(a.reception?.episodes.flatMap((e) => e.accounts.map((x) => x.claim)) ?? [])])
      if (!claims.some((x) => x.id === c && x.entity === a.event && x.attribute === "described")) problems.push(`${a.event}: no statement called ${c}`);
  }
  for (const w of works) {
    if (category.get(w.work) !== "work") problems.push(`work card: ${w.work} is not a work`);
    if (claims.filter((c) => c.entity === w.work && c.attribute === "written" && c.evidence.length).length !== 1) problems.push(`${w.work}: needs one sourced claim saying when it was written`);
    if (w.person && category.get(w.person) !== "person") problems.push(`${w.work}: ${w.person} is not a person`);
    for (const p of [w.place, w.sentFrom]) if (p && !has(places, p)) problems.push(`${w.work}: unknown place ${p}`);
  }
  for (const t of topics) {
    const allowed = t.kind === "idea" ? ["concept"] : t.kind === "patriarchate" || t.kind === "see" ? ["ecclesiastical_unit"] : ["institution"];
    if (!allowed.includes(category.get(t.topic) ?? "")) problems.push(`${t.topic}: a ${t.kind} cannot be a ${category.get(t.topic)}`);
    if (t.place && !has(places, t.place)) problems.push(`${t.topic}: unknown place ${t.place}`);
    for (const c of t.sections.flatMap((s) => s.claims))
      if (!claims.some((x) => x.id === c && x.entity === t.topic && x.attribute === "described")) problems.push(`${t.topic}: no statement called ${c}`);
    for (const g of t.guides ?? []) if (!claims.some((x) => x.entity === t.topic && x.evidence.some((e) => e.source === g.source))) problems.push(`${t.topic}: follows ${g.source}, but no statement draws on it`);
    for (const w of t.works) if (category.get(w) !== "work") problems.push(`${t.topic}: ${w} is not a work`);
    for (const c of t.councils) if (!councils.some((x) => x.event === c)) problems.push(`${t.topic}: unknown council ${c}`);
    if (!relationships.some((r) => r.object === t.topic && category.get(r.subject) === "person")) problems.push(`${t.topic}: tied to no person`);
  }
  for (const study of data.studies) {
    for (const c of read(`${study.name}, chapter`, Chapter, study.life, (x) => x.title)) {
      for (const s of c.claims) if (!claims.some((x) => x.id === s && x.entity === study.self && x.attribute === "described")) problems.push(`${c.title}: no statement called ${s}`);
      for (const m of c.mentions)
        if (!people.some((p) => p.person === m) && !councils.some((x) => x.event === m) && !topics.some((t) => t.topic === m)) problems.push(`${c.title}: ${m} has no panel to go to`);
    }
    for (const x of read(`${study.name}, exile`, Exile, study.exiles, (e) => e.claim)) {
      if (!people.some((p) => p.person === x.by)) problems.push(`${x.name}: ${x.by} is not on the map`);
      if (!claims.some((c) => c.id === x.claim && c.entity === study.self && c.time)) problems.push(`${x.name}: no dated statement called ${x.claim}`);
    }
    study.route.forEach((stop, i) => {
      const at = (k: string | undefined) => claims.find((c) => c.id === k);
      const stay = at(stop);
      const before = at(study.route[i - 1])?.time;
      const place = places.find((p) => p.id === stay?.place);
      if (!stay?.time) problems.push(`route: no stay called ${stop}`);
      else if (before && before.to > stay.time.from) problems.push(`route: ${stop} starts before the stay ahead of it ends`);
      if (place && place.lat === null && !place.region) problems.push(`route: ${stop} is at a place the map cannot draw`);
    });
  }
  for (const l of read("saint link", SaintLink, data.saintLinks, (x) => x.id)) {
    for (const s of l.saints) if (!data.studies.some((x) => x.self === s)) problems.push(`${l.id}: ${s} has no study`);
    for (const c of l.claims) if (!claims.some((x) => x.id === c && l.saints.some((s) => s === x.entity) && x.attribute === "described")) problems.push(`${l.id}: no statement called ${c}`);
    for (const t of l.topics) if (!topics.some((x) => x.topic === t)) problems.push(`${l.id}: ${t} has no panel to go to`);
  }
  for (const s of signatures) {
    if (!councils.some((c) => c.event === s.event)) problems.push(`${s.id}: unknown council ${s.event}`);
    if (!has(places, s.place)) problems.push(`${s.id}: unknown place ${s.place}`);
    if (!has(sources, s.source)) problems.push(`${s.id}: unknown source ${s.source}`);
  }
  return problems;
}
