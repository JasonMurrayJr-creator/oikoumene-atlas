import type { Kind, Link } from "./atlas-data";
import { isOn } from "./time";

/* How people stood to the saint of a study, and how that changed. A person can hold one side for some years and another later,
   so every answer here belongs to a moment. */

export interface Standing {
  kind: Kind | "self" | null;
  /* "before" the first link, "now" within one, "after" one has ended, and "all" when no moment is set. */
  phase: "before" | "now" | "after" | "all";
  text: string;
  /* The link it rests on, and when this standing began. */
  link?: Link;
  since?: number;
  /* They stood differently before. */
  turned: boolean;
}

/* The classes that colour a ring. */
export const ring = ({ kind, phase }: Standing) => `${kind ?? "unsided"}${phase === "after" ? " past" : ""}`;

/* Six months, which is six seconds of play at the normal speed: long enough to notice a change and read it. */
export const isFresh = (s: Standing, t: number | null, linger: number) => t !== null && s.since !== undefined && t - s.since < 0.5 * linger;

export function standings(self: string, links: Link[]) {
  const withSelf = new Map<string, Link[]>();
  for (const l of links) {
    const other = l.to === self ? l.from : l.from === self ? l.to : undefined;
    if (other) withSelf.set(other, [...(withSelf.get(other) ?? []), l].sort((a, b) => a.time.from - b.time.from || a.time.to - b.time.to));
  }

  /* A person's links with the saint, in order of time. */
  const stepsOf = (id: string): Link[] => withSelf.get(id) ?? [];

  function standing(id: string, t: number | null): Standing {
    if (id === self) return { kind: "self", phase: "all", text: "", turned: false };
    const steps = stepsOf(id);
    /* With all years shown, the ring has the side they ended on. */
    if (t === null) return { kind: steps.at(-1)?.kind ?? null, phase: "all", text: "", link: steps.at(-1), turned: false };
    const now = steps.findLast((l) => isOn(l.time, t));
    if (now) return { kind: now.kind, phase: "now", text: now.claim.stance!.now, link: now, since: now.time.from, turned: steps.some((l) => l.time.to <= now.time.from) };
    const last = steps.filter((l) => l.time.to < t).reduce<Link | undefined>((a, b) => (a && a.time.to > b.time.to ? a : b), undefined);
    if (!last) return { kind: null, phase: "before", text: steps.length ? "No side taken yet" : "No recorded link", turned: false };
    const { now: was, after } = last.claim.stance!;
    return { kind: last.kind, phase: "after", text: after ?? `Earlier: ${was[0]!.toLowerCase()}${was.slice(1)}`, link: last, since: last.time.to, turned: !!after };
  }

  /* Everyone whose side changed, in the order of their first change. Two steps on the saint's own side, such as
     signing for him and later defending him as patriarch, are no change. */
  const change = (steps: Link[]) => steps.find((b, i) => i > 0 && steps[i - 1]!.time.to <= b.time.from && (steps[i - 1]!.kind !== b.kind || b.kind !== "ally"));
  const turned = [...withSelf].flatMap(([id, steps]) => { const at = change(steps); return at ? [{ id, at: at.time.from }] : []; })
    .sort((a, b) => a.at - b.at).map((x) => x.id);

  return { stepsOf, standing, turned };
}
