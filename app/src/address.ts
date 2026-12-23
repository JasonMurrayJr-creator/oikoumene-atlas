import { beginnings, councils, kinds, PALAMAS, sees, topicById, works, personById, councilById, type Beginning, type Kind, type Selection } from "./atlas-data";
import type { Shown } from "./Constellation";

/* A link to what is on the screen, such as #person-akindynos--at-1344-50--off-family.
   It holds only letters, digits and hyphens, because a page inside another page cannot pass on anything else. */
export interface Spot { lon: number; lat: number; zoom: number }
export interface Scene { selection: Selection | null; t: number | null; beginning: Beginning; shown: Shown; spot?: Spot }

export const everything = (): Shown => ({ kinds: new Set(kinds.map((k) => k.id)), councils: new Map(), journey: true, letters: true, institutions: true });
export const start = (): Scene => ({ selection: { type: "person", id: PALAMAS }, t: null, beginning: beginnings[0], shown: everything() });

const SWITCHES = ["journey", "letters", "institutions"] as const;
const tail = (id: string) => id.slice(id.indexOf(":") + 1);

function subject(s: Selection | null): string {
  if (!s) return "map";
  if (s.work) return `work-${tail(s.work)}`;
  return `${s.type}-${s.type === "see" ? sees.find((x) => x.id === s.id)!.slug : tail(s.id)}`;
}

function lookUp(text: string): Selection | null | undefined {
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
  return work ? { type: "person", id: PALAMAS, work: work.id } : undefined;
}

export function write({ selection, t, beginning, shown, spot }: Scene): string {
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
    subject(selection),
    ...(beginning === beginnings[0] ? [] : [beginning.id]),
    ...(t === null ? [] : [`at-${t.toFixed(2).replace(".", "-")}`]),
    ...off.map((o) => `off-${o}`),
    ...byHand,
    ...(spot ? [`view-${Math.round(spot.lon * 1000)}-${Math.round(spot.lat * 1000)}-${Math.round(spot.zoom * 100)}`] : []),
  ].join("--");
}

/* Undefined when the link names something this map does not hold. Parts it does not know are passed over. */
export function read(hash: string): Scene | undefined {
  const [first, ...parts] = hash.replace(/^#/, "").split("--");
  const scene = start();
  if (!first) return scene;
  const selection = lookUp(first);
  if (selection === undefined) return undefined;
  scene.selection = selection;
  for (const part of parts) {
    const at = /^at-(\d{4})-(\d{2})$/.exec(part);
    const view = /^view-(\d+)-(\d+)-(\d+)$/.exec(part);
    const [, word, named] = /^(on|off)-(.+)$/.exec(part) ?? [];
    const off = word === "off" ? named : undefined;
    const switched = named === "councils" ? councils : councils.filter((c) => c.id === `event:${named}`);
    const beginning = beginnings.find((b) => b.id === part);
    if (at) scene.t = Math.min(1368.99, Math.max(beginnings[0].at, Number(`${at[1]}.${at[2]}`)));
    else if (view) scene.spot = { lon: Number(view[1]) / 1000, lat: Number(view[2]) / 1000, zoom: Number(view[3]) / 100 };
    else if (beginning) scene.beginning = beginning;
    else if (switched.length) for (const c of switched) scene.shown.councils.set(c.id, word === "on");
    else if (off && SWITCHES.includes(off as (typeof SWITCHES)[number])) scene.shown[off as (typeof SWITCHES)[number]] = false;
    else if (off) scene.shown.kinds.delete(off as Kind);
  }
  if (scene.t !== null && scene.t < scene.beginning.from) scene.beginning = beginnings[0];
  return scene;
}

export const same = (a: Selection | null, b: Selection | null) => subject(a) === subject(b);
