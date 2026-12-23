import { StrictMode, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import "./fonts";
import "./style.css";
import claimRows from "../data/claims.json";
import disputes from "../data/disputes.json";
import sourceRows from "../data/sources.json";
import portrait from "./portraits/gregory-palamas.webp";
import type { Claim, Evidence, Source } from "./schema";
import { SiteBar } from "./SiteBar";

const dispute = disputes.find((d) => d.id === "dispute:palamas-death-year")!;
const claims = (claimRows as unknown as Claim[]).filter((c) => c.dispute === dispute.id);
const sources = new Map((sourceRows as Source[]).map((s) => [s.id, s]));
const preferred = claims.find((c) => c.preferred)!;
const yearOf = (c: Claim) => c.date!.startEarliest!;
const evidence = claims.flatMap((c) => c.evidence);
const opened = evidence.filter((e) => e.access === "read").length;

/* The diagram runs from 1347 to 1360. 14 November is 0.87 of the way through a year. */
const START = 1347;
const END = 1360;
const at = (year: number) => `${((Math.max(START, year) - START) / (END - START)) * 100}%`;

function Reckonings() {
  const rows = evidence.flatMap((e) => (e.reckoning ? [e.reckoning] : []));
  return (
    <div className="reckonings">
      <div className="axis" aria-hidden="true">
        <div className="track">
          {claims.map((c) => <b key={c.id} className={c.preferred ? "preferred" : ""} style={{ left: at(yearOf(c) + 0.87) }}><span className="century">{String(yearOf(c)).slice(0, 2)}</span>{String(yearOf(c)).slice(2)}</b>)}
          <span style={{ left: 0 }}>1347</span>
        </div>
      </div>
      <ol>
        {rows.map((r) => (
          <li key={r.label}>
            <p><b>{r.label}</b> {r.detail} <em>{r.style === "before" ? `Dead by the end of ${r.year}` : `Points to ${r.year}`}</em></p>
            <div className="track" aria-hidden="true">
              {claims.map((c) => <i key={c.id} className={c.preferred ? "line preferred" : "line"} style={{ left: at(yearOf(c) + 0.87) }} />)}
              <span className={`bar ${r.style} ${r.year === yearOf(preferred) ? "preferred" : ""} ${r.from < START ? "earlier" : ""}`} style={{ left: at(r.from), right: `calc(100% - ${at(r.to)})` } as CSSProperties} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function EvidenceItem({ e }: { e: Evidence }) {
  const source = sources.get(e.source)!;
  const via = e.via && sources.get(e.via.source)!;
  return (
    <li>
      <p><b title={source.citation}>{source.short}</b>{e.locator && <>, {e.locator}</>}</p>
      <p>{e.says}</p>
      <p className={`access ${e.access}`}>{via ? `Reported through ${via.short}, ${e.via!.locator}` : "Opened directly"}</p>
    </li>
  );
}

function Page() {
  return (
    <div className="death-page">
      <SiteBar page="death-date" />
      <main>
        <section className="hero">
          <div>
            <h1>When did Gregory Palamas die?</h1>
            <p className="answer">This atlas prefers <strong>14 November {yearOf(preferred)}</strong>.</p>
            <p>The day is agreed: he died just after the feast of St John Chrysostom. The year is disputed. Sources from his own century point to 1357, 1358 or 1359.</p>
            <p><a href="./constantinople-1351.html#PAL-003">See Palamas on the map of the council of 1351</a></p>
          </div>
          <figure>
            <img src={portrait} width="760" height="890" alt="Illustration of a bearded bishop saint with a gold halo, holding a red Gospel book" />
            <figcaption>St Gregory Palamas. Modern illustration.</figcaption>
          </figure>
        </section>

        <section className="diagram">
          <h2>Only the brief chronicles name a year. The others have to be counted.</h2>
          <p>Each bar shows what a source gives us, and the year where it ends.</p>
          <Reckonings />
        </section>

        <section className="claims">
          <h2>The evidence for each year</h2>
          <div>
            {claims.map((c) => (
              <article key={c.id} className={c.preferred ? "preferred" : ""}>
                <h3>{yearOf(c)}</h3>
                <p className="standing">{c.preferred ? "Preferred, but disputed" : "Recorded as an alternative"}</p>
                <p>{c.interpretation}</p>
                <ul>{c.evidence.map((e) => <EvidenceItem key={e.source} e={e} />)}</ul>
              </article>
            ))}
          </div>
        </section>

        <section className="open-question">
          <div>
            <h2>What 1357 does not explain</h2>
            <p>Philotheos Kokkinos knew Palamas and was careful with intervals. If Palamas died in 1357, he had been bishop for about ten and a half years, not twelve and a half. Russell calls this difficult to explain, and it is the reason the date stays marked as disputed.</p>
          </div>
          <div>
            <h2>How far this has been checked</h2>
            <p>Of the {evidence.length} citations here, {opened} were opened directly in the project library. The other {evidence.length - opened} are known through Russell's book, and each one says so.</p>
            <p>Jason Murray chose 1357 as the preferred year on 22 December 2026. No outside specialist has reviewed this page yet.</p>
          </div>
        </section>

        <section className="works">
          <h2>Works cited</h2>
          <ul>{[...new Set(evidence.flatMap((e) => [e.source, ...(e.via ? [e.via.source] : [])]))].map((id) => <li key={id}>{sources.get(id)!.citation}</li>)}</ul>
        </section>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><Page /></StrictMode>);
