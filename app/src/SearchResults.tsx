import { useEffect, useMemo, useState, type ReactNode } from "react";
import { loadTexts, loose, plain, searchSite, type Hit } from "./search-model";

const faces = import.meta.glob<string>("./portraits/*-face.webp", { eager: true, query: "?url", import: "default" });
export const pageFor = (query: string) => `./search.html?q=${encodeURIComponent(query.trim())}`;

/* The words that were looked for, marked in the text, with the part of a long text that holds them. */
function Marked({ text, query, most = 190 }: { text: string; query: string; most?: number }) {
  const terms = plain(query).split(/[^\p{L}\p{N}]+/u).filter((t) => t.length > 2);
  const fits = (w: string) => { const p = plain(w); return p.length > 2 && terms.some((t) => p.startsWith(t) || (t.length > 3 && loose(p) === loose(t))); };
  const parts = text.split(/([\p{L}\p{N}\p{M}]+)/u);
  const first = parts.findIndex((p, i) => i % 2 === 1 && fits(p));
  let from = 0;
  if (text.length > most && first > 0) {
    let back = 0;
    from = first;
    while (from > 0 && back < 60) back += parts[--from]!.length;
  }
  const out: ReactNode[] = from > 0 ? ["… "] : [];
  let used = 0;
  let i = from;
  for (; i < parts.length && used < most; i++) { used += parts[i]!.length; out.push(i % 2 === 1 && fits(parts[i]!) ? <mark key={i}>{parts[i]}</mark> : parts[i]); }
  if (i < parts.length) out.push(" …");
  return <>{out}</>;
}

const CHIPS = 9;
function Result({ hit, query, onLeave }: { hit: Hit; query: string; onLeave?: () => void }) {
  const [all, setAll] = useState(false);
  const shown = all ? hit.lists : hit.lists.slice(0, CHIPS);
  return (
    <li className={hit.face ? "with-face" : undefined}>
      {hit.face && <img src={faces[`./portraits/${hit.face}-face.webp`]} alt="" width="44" height="44" loading="lazy" />}
      <div>
        <a className="result" href={hit.href} onClick={onLeave}>{hit.name}</a>
        {hit.detail && <p><Marked text={hit.detail} query={query} /></p>}
        {hit.lists.length > 0 && (
          <p className="lists">
            {shown.map((l) => <a key={l.href} href={l.href} onClick={onLeave}>{l.text}</a>)}
            {hit.lists.length > shown.length && <button type="button" onClick={() => setAll(true)}>{hit.lists.length - shown.length} more</button>}
          </p>
        )}
        {hit.joined && <p className="judged">{hit.joined}.</p>}
        {hit.perhaps?.map((p) => <p key={p.href} className="judged">Perhaps also at <a href={p.href} onClick={onLeave}>{p.text}</a>. {p.why}</p>)}
      </div>
    </li>
  );
}

/* The results, in groups. In the window over a page each group shows its first few; the page of results can show them all. */
export function SearchResults({ query, whole = false, onLeave }: { query: string; whole?: boolean; onLeave?: () => void }) {
  const [ready, setReady] = useState(false);
  const [group, setGroup] = useState("");
  const [most, setMost] = useState<Record<string, number>>({});
  useEffect(() => { void loadTexts().then(() => setReady(true)); }, []);
  useEffect(() => { setGroup(""); setMost({}); }, [query]);
  /* eslint-disable-next-line react-hooks/exhaustive-deps -- the texts arrive later and add to the results */
  const found = useMemo(() => searchSite(query), [query, ready]);
  if (!query.trim()) return <Examples />;
  const total = found.reduce((n, g) => n + g.total, 0);
  const start = whole ? 8 : 4;
  const open = found.filter((g) => !group || g.id === group);
  return (
    <div className="results">
      <p className="visually-hidden" role="status">{ready || total ? `${total} results` : "Searching"}</p>
      {!total && ready && <p className="nothing">Nothing in the atlas matches “{query.trim()}”. Try one word of the name, or another spelling.</p>}
      {whole && found.length > 1 && (
        <div className="kinds" role="group" aria-label="Kinds of result">
          <button type="button" aria-pressed={!group} onClick={() => setGroup("")}>Everything <span>{total}</span></button>
          {found.map((g) => <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>{g.label} <span>{g.total}</span></button>)}
        </div>
      )}
      {open.map((g) => {
        const limit = most[g.id] ?? (group ? 30 : start);
        return (
          <section key={g.id} aria-label={g.label}>
            <h2>{g.label} <span>{g.total}</span></h2>
            <ul>{g.hits(limit).map((h, i) => <Result key={`${h.href} ${h.name} ${i}`} hit={h} query={query} onLeave={onLeave} />)}</ul>
            {g.total > limit && (whole
              ? <button type="button" onClick={() => setMost({ ...most, [g.id]: limit + 50 })}>Show more</button>
              : <a className="more" href={pageFor(query)}>See all {g.total}</a>)}
          </section>
        );
      })}
    </div>
  );
}

const TRY = ["Theodoret", "Ephesus 431", "İznik", "icons", "Kyrillos", "Triads"];
const Examples = () => (
  <div className="examples">
    <p>Find a bishop, a saint, a city by its old or modern name, a council, a canon or a word in what the councils decided.</p>
    <p className="lists">{TRY.map((t) => <a key={t} href={pageFor(t)}>{t}</a>)}</p>
  </div>
);

export default SearchResults;
