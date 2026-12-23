import type { Claim, CouncilActs } from "./schema";

export interface Titled { name: string; claim: Claim }
/* What happened at a council, what it decided and taught, and the canons it issued or relied on. */
export interface Acts { synopsis: Claim[]; decisions: Titled[]; definitions: Titled[]; definitionNote: string | null; issued: Titled[]; cited: Titled[]; canonNote: string | null }

/* Puts the statements in the places where the record of a council names them. */
export function resolveActs(a: CouncilActs, claims: Map<string, Claim>): Acts {
  const titled = (rows: { name: string; claim: string }[]) => rows.map((r) => ({ name: r.name, claim: claims.get(r.claim)! }));
  return {
    synopsis: a.synopsis.map((c) => claims.get(c)!), decisions: titled(a.decisions), definitions: titled(a.definitions), definitionNote: a.definitionNote,
    issued: titled(a.canons.issued), cited: titled(a.canons.cited), canonNote: a.canonNote,
  };
}
