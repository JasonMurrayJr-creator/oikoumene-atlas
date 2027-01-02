import { useState, type ReactNode } from "react";
import type { Acts, Reception, Titled, Voice } from "./acts";
import type { Claim, Evidence } from "./schema";
import { sources } from "./sources";

/* How the site shows a statement with its evidence. Every page uses these. */

export const ASSESSMENT: Record<Claim["assessment"], string> = {
  attested: "", strongly_supported: "", inferred: "Inferred", disputed: "Disputed", uncertain: "Uncertain", unverified: "Not verified",
};
const ACCESS: Record<Evidence["access"], string> = { read: "", cited_via: "", catalogue_only: "Not opened.", legacy_unchecked: "Page not reopened." };

/* A statement can be linked to: chalcedon-451.html#act-chalcedon-451-4. */
const anchor = (c: Claim) => c.id.slice(c.id.indexOf(":") + 1);

/* How far the atlas itself has checked a statement. This is a different question from how certain the history is. */
const reviewOf = (c: Claim) => (c.status === "approved" || c.status === "published" ? `Reviewed by ${c.approvedBy}, ${c.approvedOn}` : c.status === "under_review" ? "Under review" : "Not yet reviewed");

export function Proof({ claim, plain = false }: { claim: Claim; plain?: boolean }) {
  const [cited, setCited] = useState(false);
  return (
    <>
      {!plain && claim.evidence.map((e, i) => <p key={i}>{e.says}</p>)}
      {claim.interpretation && <p className="reasoning">{claim.interpretation}</p>}
      <p className="proof">
        {ASSESSMENT[claim.assessment] && <em>{ASSESSMENT[claim.assessment]}</em>}
        {claim.evidence.map((e, i) => (
          <span key={i}><button type="button" className="cite" aria-expanded={cited} title="Show the full reference" onClick={() => setCited(!cited)}>{sources.get(e.source)!.short}{e.locator && `, ${e.locator}`}{e.via && `, as reported in ${sources.get(e.via.source)!.short}, ${e.via.locator}`}.</button> {ACCESS[e.access]} </span>
        ))}
        <a className="review" href="./method.html#review" title="How far this atlas has checked its own wording and references. It does not say how certain the event is.">{reviewOf(claim)}</a>
      </p>
      {cited && <ul className="citations">{[...new Set(claim.evidence.flatMap((e) => [e.source, ...(e.via ? [e.via.source] : [])]))].map((s) => <li key={s}>{sources.get(s)!.citation}</li>)}</ul>}
    </>
  );
}

export function WhatItDid({ acts, open = false }: { acts: Acts; open?: boolean }) {
  const list = (rows: Titled[]) => rows.map((r) => <div key={r.claim.id} id={anchor(r.claim)} className="statement"><h4>{r.name}</h4><Proof claim={r.claim} /></div>);
  const part = (title: string, count: string, body: ReactNode) => (
    <details className="part" open={open}>
      <summary>{title} <span>{count}</span></summary>
      {body}
    </details>
  );
  return (
    <section className="acts">
      <h3>What happened</h3>
      {acts.synopsis.map((c) => <div key={c.id} id={anchor(c)} className="statement"><Proof claim={c} /></div>)}
      <div className="parts">
        {part("Decisions", String(acts.decisions.length), list(acts.decisions))}
        {part("Definitions", acts.definitions.length ? String(acts.definitions.length) : "none known", <>{acts.definitionNote && <p className="reasoning">{acts.definitionNote}</p>}{list(acts.definitions)}</>)}
        {part("Canons", [acts.issued.length ? `${acts.issued.length} issued` : acts.cited.length ? "none issued" : "none known", acts.cited.length && `${acts.cited.length} older cited`].filter(Boolean).join(", "), (
          <>
            {acts.canonNote && <p className="reasoning">{acts.canonNote}</p>}
            {list(acts.issued)}
            {acts.issued.length > 0 && acts.cited.length > 0 && <h4 className="older">Older canons and rulings it relied on</h4>}
            {list(acts.cited)}
          </>
        ))}
      </div>
    </section>
  );
}

const VOICES: Record<Voice, string> = {
  agreed: "What happened", upheld: "On the side of the council", refused: "On the side of those who refused it", historians: "Weighing the accounts",
};

export function HowReceived({ reception: r }: { reception: Reception }) {
  return (
    <section className="acts reception" id="reception">
      <h3>{r.title}</h3>
      <p className="reasoning">{r.lead}</p>
      <div className="parts">
        {r.episodes.map((e, i) => (
          <details key={e.name} className="part" open={i === 0}>
            <summary>{e.name} <span>{e.when}</span></summary>
            {e.accounts.map((a) => <div key={a.claim.id} id={anchor(a.claim)} className={`statement ${a.voice}`}><h4>{VOICES[a.voice]}</h4><Proof claim={a.claim} /></div>)}
          </details>
        ))}
      </div>
    </section>
  );
}
