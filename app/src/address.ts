import { kinds, type Beginning, type Kind, type Selection, type Study } from "./atlas-data";
import type { Shown } from "./Constellation";
import { first as usual, studies } from "./studies";

/* A link to what is on the screen, such as #person-akindynos--at-1344-50--off-family.
   One that belongs to another study than Palamas says so: #person-antony--athanasius--at-0338-52.
   It holds only letters, digits and hyphens, because a page inside another page cannot pass on anything else. */
export interface Spot { lon: number; lat: number; zoom: number }
export interface Scene { study: Study; selection: Selection | null; t: number | null; beginning: Beginning; shown: Shown; spot?: Spot }

export const everything = (): Shown => ({ kinds: new Set(kinds.map((k) => k.id)), councils: new Map(), journey: true, letters: true, institutions: true });
export const start = (study: Study = usual): Scene => ({ study, selection: { type: "person", id: study.self }, t: null, beginning: study.years.beginnings[0]!, shown: everything() });

const SWITCHES = ["journey", "letters", "institutions"] as const;
const tail = (id: string) => id.slice(id.indexOf(":") + 1);

function subject({ sees }: Study, s: Selection | null): string {
  if (!s) return "map";
  if (s.work) return `work-${tail(s.work)}`;
  return `${s.type}-${s.type === "see" ? sees.find((x) => x.id === s.id)!.slug : tail(s.id)}`;
}

function lookUp({ self, personById, councilById, topicById, sees, works }: Study, text: string): Selection | null | undefined {
  if (text === "map") return null;
  const cut = text.indexOf("-");
  const [type, slug] = [text.slice(0, cut), text.slice(cut + 1)];
  const known = (id: string | undefined): Selection | undefined => (id ? { type: type as Selection["type"], id } : undefined);
  if (type === "person") return known(personById.get(`person:${slug}`)?.id);
  if (type === "council") return known(councilById.get(`event:${slug}`)?.id);
  if (type === "see") return known(sees.find((s) => s.slug === slug)?.id);
  if (type === "idea") return known(topicById.get(`concept:${slug}`)?.id);
  if (type === "institution") return known((topicById.get(`institution:${slug}`) ?? topicById.get(`unit:${slug}`))?.id);
  const work = type === "work" && works.find((w) => w.id === `work:${slug}`);
  return work ? { type: "person", id: self, work: work.id } : undefined;
}

export function write({ study, selection, t, beginning, shown, spot }: Scene): string {
  const { councils } = study;
  const off = [
    ...kinds.filter((k) => !shown.kinds.has(k.id)).map((k) => k.id),
    ...SWITCHES.filter((s) => !shown[s]),
  ];
  /* Councils follow the timeline unless they are switched by hand. */
  const byHand = ([["on", true], ["off", false]] as const).flatMap(([word, on]) => {
    const set = councils.filter((c) => shown.councils.get(c.id) === on);
    return set.length === councils.length ? [`${word}-councils`] : set.map((c) => `${word}-${tail(c.id)}`);
  });
  return [
    subject(study, selection),
    ...(study === usual ? [] : [study.id]),
    ...(beginning === study.years.beginnings[0] ? [] : [beginning.id]),
    ...(t === null ? [] : [`at-${t.toFixed(2).padStart(7, "0").replace(".", "-")}`]),
    ...off.map((o) => `off-${o}`),
    ...byHand,
    ...(spot ? [`view-${spot.lon < 0 ? "w" : ""}${Math.abs(Math.round(spot.lon * 1000))}-${Math.round(spot.lat * 1000)}-${Math.round(spot.zoom * 100)}`] : []),
  ].join("--");
}

/* Undefined when the link names something this map does not hold. Parts it does not know are passed over. */
export function read(hash: string): Scene | undefined {
  const [first, ...parts] = hash.replace(/^#/, "").split("--");
  const named = studies.find((s) => parts.includes(s.id));
  if (!first) return start();
  /* A link that lost the name of its study still finds what it names. */
  const found = (named ? [named] : [usual, ...studies]).map((study) => ({ study, selection: lookUp(study, first) })).find((x) => x.selection !== undefined);
  if (!found) return undefined;
  const { study } = found;
  const { beginnings } = study.years;
  const scene: Scene = { ...start(study), selection: found.selection! };
  for (const part of parts) {
    const at = /^at-(\d{4})-(\d{2})$/.exec(part);
    const view = /^view-(w?)(\d+)-(\d+)-(\d+)$/.exec(part);
    const [, word, named] = /^(on|off)-(.+)$/.exec(part) ?? [];
    const off = word === "off" ? named : undefined;
    const switched = named === "councils" ? study.councils : study.councils.filter((c) => c.id === `event:${named}`);
    const beginning = beginnings.find((b) => b.id === part);
    if (at) scene.t = Math.min(study.years.last - 0.01, Math.max(beginnings[0]!.at, Number(`${at[1]}.${at[2]}`)));
    else if (view) scene.spot = { lon: ((view[1] ? -1 : 1) * Number(view[2])) / 1000, lat: Number(view[3]) / 1000, zoom: Number(view[4]) / 100 };
    else if (beginning) scene.beginning = beginning;
    else if (switched.length) for (const c of switched) scene.shown.councils.set(c.id, word === "on");
    else if (off && SWITCHES.includes(off as (typeof SWITCHES)[number])) scene.shown[off as (typeof SWITCHES)[number]] = false;
    else if (off) scene.shown.kinds.delete(off as Kind);
  }
  if (scene.t !== null && scene.t < scene.beginning.from) scene.beginning = beginnings[0]!;
  return scene;
}

export const same = (a: Scene, b: Scene) => a.study === b.study && subject(a.study, a.selection) === subject(b.study, b.selection);
