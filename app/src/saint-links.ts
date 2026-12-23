import cardRows from "../data/saint-links.json";
import claimRows from "../data/saint-link-claims.json";
import type { Study, Topic } from "./atlas-data";
import type { Claim, SaintLinkCard } from "./schema";
import { studies } from "./studies";

/* What ties one saint of the atlas to another: a quotation, a shared argument, a disputed passage.
   A card names the two saints, so any pair of studies can have them. */
export interface SaintLink { id: string; title: string; between: Study[]; claims: Claim[]; topics: { study: Study; topic: Topic }[] }

const claims = new Map((claimRows as Claim[]).map((c) => [c.id, c]));
export const saintLinks: SaintLink[] = (cardRows as SaintLinkCard[]).map((card) => ({
  id: card.id,
  title: card.title,
  between: studies.filter((s) => card.saints.includes(s.self)),
  claims: card.claims.map((c) => claims.get(c)!),
  topics: card.topics.flatMap((id) => studies.flatMap((study) => { const topic = study.topicById.get(id); return topic ? [{ study, topic }] : []; })),
}));

/* The links of one saint, or of one of his ideas, under the saint at the other end. */
export function linksFrom(study: Study, topic?: string): { other: Study; links: SaintLink[] }[] {
  const own = saintLinks.filter((l) => l.between.includes(study) && (!topic || l.topics.some((x) => x.topic.id === topic)));
  return studies.filter((s) => s !== study).map((other) => ({ other, links: own.filter((l) => l.between.includes(other)) })).filter((g) => g.links.length);
}
