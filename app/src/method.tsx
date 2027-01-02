import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./fonts";
import "./look.css";
import "./method.css";
import changes from "../data/site/changes.json";
import joined from "../data/site/same-man-counts.json";
import method from "../data/site/method.json";
import { councilById, councils, pageOf, tiers, withYear } from "./site";
import { SiteBar } from "./SiteBar";

const REPO = "https://github.com/JasonMurrayJr-creator/oikoumene-atlas";
const n = (v: number) => v.toLocaleString("en");
const { claims, evidence, works, lists, corrections } = method;
const entries = councils.reduce((sum, c) => sum + c.count, 0);
const unplaced = councils.reduce((sum, c) => sum + c.unplaced, 0);
const notOpened = evidence.total - evidence.access.read;

const KINDS = [
  ["Texts from the time", ["primary", "critical_edition"]],
  ["Translations", ["translation"]],
  ["Modern scholarship", ["scholarship"]],
  ["Reference works", ["reference"]],
] as const;
const day = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function Page() {
  return (
    <div className="method">
      <SiteBar page="method" />
      <main>
        <header>
          <h1>Method and sources</h1>
          <p>How the atlas records what it says, how far it has been checked, and what has been corrected.</p>
          <nav aria-label="On this page"><a href="#records">What is recorded</a><a href="#review">Certainty and review</a><a href="#places">Places</a><a href="#works">Works cited</a><a href="#lists">Council lists</a><a href="#joined">Bishops in several lists</a><a href="#corrections">Corrections</a></nav>
        </header>

        <section id="records">
          <h2>What is recorded</h2>
          <p>There are two kinds of record. The council maps hold {n(entries)} entries, and each one is a name in a list, usually with a see. The lives of the three saints and the accounts of what councils decided are made of {n(claims.total)} statements, each tied to a source and, where the source has them, a page or section.</p>
          <p>An entry is not the same as a bishop. A few names stand twice in one list, a bishop who came to two councils is counted at each, and some entries are legates, abbots or cardinals. Another {n(unplaced)} names could not be placed, and they are listed on their council’s page.</p>
        </section>

        <section id="review">
          <h2>Certainty and review are separate questions</h2>
          <p>Each statement answers both. The first is how sure the history is. Of the {n(claims.total)} statements, {claims.assessment.disputed} are marked as disputed, {claims.assessment.uncertain} as uncertain and {claims.assessment.inferred} as inferred. A dispute keeps every reading that has been recorded for it, and says which one the atlas prefers if it prefers one.</p>
          <p>The second is whether the atlas’s own wording and references have been reviewed. {n(claims.status.under_review)} statements are under review and {n(claims.status.candidate)} have not been reviewed yet. No outside specialist has approved any of them.</p>
          <p>The sources are cited {n(evidence.total)} times. In {n(evidence.access.read)} of those the text itself was opened, sometimes in translation. The other {notOpened} are known through another author, from a catalogue, or from an older note whose page has not been reopened, and the citation says so.</p>
        </section>

        <section id="places">
          <h2>Places, lines and roads</h2>
          <dl>
            <div><dt>Firmly placed</dt><dd>A known site, securely identified with its see. {n(tiers.A)} entries.</dd></div>
            <div><dt>Placed within its district</dt><dd>The district is known but not the exact site, or the identification is only probable. {n(tiers.B)} entries.</dd></div>
            <div><dt>Uncertain or disputed</dt><dd>The site is approximate or contested, or the entry stands at a regional point. {n(tiers.C)} entries.</dd></div>
          </dl>
          <p>Most places come from the Pleiades gazetteer and the Barrington Atlas. The lines on a council’s map join each see to the meeting place and are not routes. On the map of the saints, the road between two known places is not recorded in any source used here. The Roman roads and frontier on four council maps were sketched by hand without a source, and they are off until you turn them on.</p>
        </section>

        <section id="works">
          <h2>Works cited</h2>
          <p>These {works.length} works stand behind the statements and the corrections. Several translations are from the nineteenth century, such as the Nicene and Post-Nicene Fathers, and newer critical editions exist for some of the texts. Works marked as not read or not held are known here through other authors.</p>
          {KINDS.map(([title, kinds]) => {
            const own = works.filter((w) => (kinds as readonly string[]).includes(w.kind));
            return <details key={title}><summary>{title} <span>{own.length}</span></summary><ul>{own.map((w) => <li key={w.citation}>{w.citation}</li>)}</ul></details>;
          })}
        </section>

        <section id="lists">
          <h2>Where each council list comes from</h2>
          <p>Each list follows the edition named here. Some were read name by name, and others were taken from an open dataset and have not been checked against the printed edition.</p>
          <details><summary>The {lists.length} lists <span>{lists.length}</span></summary><ul>{lists.map((l) => <li key={l.id}><a href={pageOf(l.id)}>{withYear(l)}</a><p>{l.basis}</p></li>)}</ul></details>
        </section>

        <section id="joined">
          <h2>How bishops are joined across councils</h2>
          <p>The lists of different councils often name the same bishop. The search shows such entries as one man: {n(joined.entries)} entries for {n(joined.joined)} men. Each step from one council to the next has its own degree of certainty.</p>
          <dl>
            <div><dt>The same man, {n(joined.stated)} times</dt><dd>A record of the atlas says so, such as the note of who at Chalcedon had also been at Ephesus in 449.</dd></div>
            <div><dt>Probably the same man, {n(joined.probable)} times</dt><dd>The name and the city are the same, and no more than {joined.likely} years lie between the councils. No source read for this atlas says it, and a few may be two men of one name.</dd></div>
            <div><dt>Perhaps the same man, {n(joined.doubtful)} times</dt><dd>Up to {joined.farthest} years lie between, or another bishop held the city in the meantime, or the name or the city is in doubt. These entries stay apart, and each points to the other.</dd></div>
          </dl>
          <p>A bishop who moved to another city is joined only where a record says that he moved, so some are still missing. No specialist has checked these joins yet. The judgements made by hand are in <a href={`${REPO}/blob/main/app/data/search/same-man.json`}>one file</a>.</p>
        </section>

        <section id="corrections">
          <h2>Corrections</h2>
          <p>To report a mistake, open an <a href={`${REPO}/issues`}>issue on GitHub</a>. The <a href={`${REPO}/commits/main`}>history of the files</a> records every change.</p>
          <h3>What the pages said</h3>
          <ul className="changes">{changes.map((c) => <li key={c.was}><p className="when">{day(c.date)}{c.council && <>, <a href={pageOf(c.council)}>{withYear(councilById.get(c.council)!)}</a></>}</p><p>{c.was} {c.now}</p><p className="from">{c.source}</p></li>)}</ul>
          <h3>Entries in the council lists</h3>
          <p>The maps and the downloads both hold these corrections. The lists as they were first transcribed are kept in the <a href={`${REPO}/tree/main/data/uncorrected`}>uncorrected folder</a>.</p>
          {[...new Set(corrections.map((c) => c.council))].map((id) => {
            const own = corrections.filter((c) => c.council === id);
            const council = councilById.get(id)!;
            return <details key={id}><summary>{withYear(council)} <span>{own.length}</span></summary><ul>{own.map((c) => <li key={c.record}><a href={`${pageOf(id)}#${c.record}`}>{c.person}, {c.see}</a><p>{c.why}</p><p className="from">{c.source}</p></li>)}</ul></details>;
          })}
        </section>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><Page /></StrictMode>);
/* The sections are drawn after the page has loaded, so a link to one of them is followed here. */
requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView()));
