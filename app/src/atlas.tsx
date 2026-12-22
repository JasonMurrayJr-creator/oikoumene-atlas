import { StrictMode, useCallback, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./fonts";
import "./style.css";
import "./atlas.css";
import {
  alternatives, councilById, councils, disputes, find, FIRST_YEAR, isOn, kinds, LAST_YEAR, nameOf, PALAMAS, personById, route, sees, sources,
  type Council, type Kind, type Link, type Person, type See, type Selection, type Signer, type Stay,
} from "./atlas-data";
import { BaseMap, type Box, type Padding, type Target } from "./BaseMap";
import { Constellation, monogram, standing, type Shown } from "./Constellation";
import portrait from "./palamas.jpg";
import type { Claim, Evidence } from "./schema";
import { advance, nextEvent, previousEvent, SPEEDS } from "./playback";
import { SiteBar } from "./SiteBar";

const HOME: Target = { bounds: [22, 38.8, 32.4, 42.2], maxZoom: 7.6 };

function Atlas() {
  const [t, setT] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [selection, setSelection] = useState<Selection | null>({ type: "person", id: PALAMAS });
  const [target, setTarget] = useState<Target>(HOME);
  const [shown, setShown] = useState<Shown>(() => ({ kinds: new Set(kinds.map((k) => k.id)), councils: new Set(councils.map((c) => c.id)), journey: true, people: true }));
  const small = useMedia("(max-width: 860px)");
  const short = useMedia("(max-width: 860px) and (max-height: 720px)");
  const [layersOpen, setLayersOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(() => !matchMedia("(max-width: 860px)").matches);

  const padding = useMemo((): Padding => (small ? { left: 62, right: 50, top: t === null ? 60 : short ? 330 : 290, bottom: short ? 150 : 190 } : { left: 300, right: panelOpen ? 410 : 60, top: 60, bottom: 150 }), [small, short, panelOpen, t === null]);

  const select = useCallback((s: Selection) => {
    setSelection(s);
    setPanelOpen(true);
    setLayersOpen(false);
    if (s.type === "council") {
      const c = councilById.get(s.id)!;
      setShown((v) => ({ ...v, councils: new Set([...v.councils, s.id]) }));
      setT((now) => (now !== null && now < c.time.from ? c.time.to : now));
      setTarget({ bounds: around([{ lon: c.place.lon!, lat: c.place.lat! }, ...c.signers.flatMap((x) => x.at ?? [])]), maxZoom: 7.4 });
    } else if (s.type === "person") setShown((v) => ({ ...v, people: true }));
  }, []);
  const clear = useCallback(() => {
    setSelection((s) => {
      if (s?.type === "council") setTarget({ ...HOME });
      return null;
    });
    setPanelOpen(false);
  }, []);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const passed = Math.min(0.1, (now - last) / 1000);
      last = now;
      setT((v) => Math.min(LAST_YEAR - 0.01, advance(v ?? FIRST_YEAR, passed * speed)));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed]);
  useEffect(() => {
    if (playing && t !== null && t >= LAST_YEAR - 0.02) setPlaying(false);
  }, [playing, t]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { clear(); setLayersOpen(false); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [clear]);

  const goTo = useCallback((moment: number) => {
    setPlaying(false);
    setT(moment);
    if (small && t === null) setTarget({ ...HOME });
  }, [small, t === null]);
  return (
    <div className="atlas">
      <SiteBar page="atlas" />
      <main>
        <h1 className="visually-hidden">Gregory Palamas and the Palamite councils, on one map</h1>
        <BaseMap target={target} padding={padding} onBackground={clear}>
          {(view) => <Constellation view={view} t={t} shown={shown} selection={selection} onSelect={select} />}
        </BaseMap>
        <div className="search-dock">
          <Search onPick={(s) => {
            select(s);
            const see = s.type === "see" && sees.find((x) => x.id === s.id);
            if (see) setTarget({ bounds: around([see]), maxZoom: 7.4 });
          }} />
          <button type="button" className="layers-button" aria-expanded={layersOpen} onClick={() => { setLayersOpen(!layersOpen); setPanelOpen(false); }}>Layers</button>
        </div>
        <Layers open={layersOpen} shown={shown} setShown={setShown} current={selection} onCouncil={(id) => select({ type: "council", id })} onHome={() => setTarget({ ...HOME })} />
        {panelOpen && (
          <aside className="panel" aria-label="Details">
            <button type="button" className="close" aria-label="Close details" onClick={clear}>×</button>
            {selection?.type === "person" ? <PersonPanel key={selection.id} person={personById.get(selection.id)!} t={t} onSelect={select} onTime={goTo} />
              : selection?.type === "council" ? <CouncilPanel key={selection.id} council={councilById.get(selection.id)!} />
              : selection?.type === "see" ? <SeePanel key={selection.id} see={sees.find((s) => s.id === selection.id)!} onSelect={select} />
              : <Intro />}
          </aside>
        )}
        <Timeline t={t} playing={playing} speed={speed} onSpeed={setSpeed} onTime={goTo} onAll={() => { setPlaying(false); setT(null); }} onCouncil={(id) => select({ type: "council", id })}
          onEvent={(moment) => {
            setT(moment);
            if (t === null) setTarget({ ...HOME });
            if (small) setPanelOpen(false);
          }}
          onPlay={() => {
            if (playing) return setPlaying(false);
            if (t === null || t >= LAST_YEAR - 0.05) setT(1335);
            if (t === null) setTarget({ ...HOME });
            if (small) setPanelOpen(false);
            setPlaying(true);
          }} />
      </main>
    </div>
  );
}

function useMedia(query: string) {
  const [match, setMatch] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query);
    const change = () => setMatch(m.matches);
    m.addEventListener("change", change);
    return () => m.removeEventListener("change", change);
  }, [query]);
  return match;
}

function around(points: { lon: number; lat: number }[]): Box {
  const lon = points.map((p) => p.lon);
  const lat = points.map((p) => p.lat);
  return [Math.min(...lon) - 0.4, Math.min(...lat) - 0.4, Math.max(...lon) + 0.4, Math.max(...lat) + 0.4];
}

function Search({ onPick }: { onPick: (s: Selection) => void }) {
  const [query, setQuery] = useState("");
  const hits = find(query);
  return (
    <form className="find" role="search" onSubmit={(e) => { e.preventDefault(); if (hits[0]) { onPick(hits[0]); setQuery(""); } }}>
      <input type="search" aria-label="Find a person, council or place" placeholder="Find a person, council or place" value={query} onChange={(e) => setQuery(e.target.value)} />
      {query.trim() && (
        <ul>
          {hits.map((h) => (
            <li key={h.type + h.id}><button type="button" onClick={() => { onPick(h); setQuery(""); }}>{h.name}<span>{h.detail}</span></button></li>
          ))}
          {!hits.length && <li className="none">Nothing on this map matches.</li>}
        </ul>
      )}
    </form>
  );
}

interface LayersProps { open: boolean; shown: Shown; setShown: (f: (s: Shown) => Shown) => void; current: Selection | null; onCouncil: (id: string) => void; onHome: () => void }

function Layers({ open, shown, setShown, current, onCouncil, onHome }: LayersProps) {
  const flip = <T,>(set: Set<T>, item: T) => { const next = new Set(set); if (!next.delete(item)) next.add(item); return next; };
  const all = shown.councils.size === councils.length;
  return (
    <section className={open ? "layers open" : "layers"} aria-label="Layers">
      <h2>Saint network</h2>
      <ul>
        {kinds.map((k) => (
          <li key={k.id}>
            <label><input type="checkbox" role="switch" checked={shown.kinds.has(k.id)} onChange={() => setShown((s) => ({ ...s, people: true, kinds: flip(s.kinds, k.id as Kind) }))} />
              <Stroke kind={k.id} />{k.label}</label>
          </li>
        ))}
        <li>
          <label><input type="checkbox" role="switch" checked={shown.journey} onChange={() => setShown((s) => ({ ...s, journey: !s.journey }))} />
            <Stroke kind="journey" />Palamas's journey</label>
        </li>
      </ul>
      <h2>Councils <button type="button" className="plain" onClick={() => setShown((s) => ({ ...s, councils: new Set(all ? [] : councils.map((c) => c.id)) }))}>{all ? "Hide all" : "Show all"}</button></h2>
      <ul className="council-list">
        {councils.map((c) => (
          <li key={c.id} className={c.side}>
            <input type="checkbox" role="switch" aria-label={`Show ${c.name}`} checked={shown.councils.has(c.id)} onChange={() => setShown((s) => ({ ...s, councils: flip(s.councils, c.id) }))} />
            <button type="button" className="plain" aria-current={current?.id === c.id || undefined} onClick={() => onCouncil(c.id)}>{c.short}</button>
            <span>{c.signers.length ? `${c.signers.length} names` : "no list"}</span>
          </li>
        ))}
      </ul>
      <p className="key"><i className="for" /> upheld Palamas <i className="against" /> went against him</p>
      <p className="key">Round dot: place certain. Square: probable. Open diamond: approximate.</p>
      <button type="button" className="plain" onClick={onHome}>Back to the Aegean view</button>
    </section>
  );
}

const Stroke = ({ kind }: { kind: Kind | "journey" }) => <svg className="stroke" width="30" height="10" aria-hidden="true"><path className={kind} d="M1 7Q15 0 29 5" /></svg>;

/* Councils close together in time take turns on two rows, so each can be clicked. */
const ends = [0, 0];
const rowOf = new Map(councils.map((c) => {
  const row = c.time.from - ends[0]! >= 0.6 || ends[0]! <= ends[1]! ? 0 : 1;
  ends[row] = c.time.from;
  return [c.id, row];
}));

const yearText = (t: number) => {
  const month = new Date(2000, Math.floor((t % 1) * 12), 1).toLocaleString("en", { month: "long" });
  return `${month} ${Math.floor(t)}`;
};

interface TimelineProps { t: number | null; playing: boolean; speed: number; onSpeed: (rate: number) => void; onTime: (t: number) => void; onEvent: (t: number) => void; onAll: () => void; onPlay: () => void; onCouncil: (id: string) => void }

function Timeline({ t, playing, speed, onSpeed, onTime, onEvent, onAll, onPlay, onCouncil }: TimelineProps) {
  const at = (year: number) => `${((year - FIRST_YEAR) / (LAST_YEAR - FIRST_YEAR)) * 100}%`;
  const now = t === null ? undefined : route.findLast((s) => s.time.from <= t);
  const ahead = route.find((s) => t !== null && s.time.from > t) ?? route.at(-1)!;
  const here = now && t! <= now.time.to ? now : undefined;
  const after = t !== null && t > route.at(-1)!.time.to;
  const still = !here && ahead.place === now?.place;
  const title = after ? "After his death" : here ? here.place.name : still ? ahead.place.name : `On the way to ${ahead.place.name}`;
  const next = nextEvent(t ?? FIRST_YEAR);
  const previous = t === null ? undefined : previousEvent(t);
  /* A council stays on the card for three months after it opens, or until the next one. */
  const meeting = t === null ? undefined : councils.findLast((c) => c.time.from <= t && t <= c.time.from + 0.25);
  const start = here ? here.time.from : now?.time.to ?? FIRST_YEAR;
  const end = here ? here.time.to : after ? LAST_YEAR : ahead.time.from;
  return (
    <>
      {t !== null && (
        <div className="chapter" aria-live={playing ? "off" : "polite"}>
          <div key={`${title}${start}`} className="words">
            <p className="when">{here ? here.time.label : after ? "1357 to 1368" : still ? "Between two records" : "On the road"}</p>
            <h2>{title}</h2>
            {here && <p>{here.claim.evidence[0]!.says}</p>}
            {after && <p>The argument went on without him. In April 1368 a synod in Constantinople proclaimed him a saint.</p>}
            {here && <p className="proof">{ASSESSMENT[here.claim.assessment] && <em>{ASSESSMENT[here.claim.assessment]}</em>}{sources.get(here.claim.evidence[0]!.source)!.short}, {here.claim.evidence[0]!.locator}</p>}
          </div>
          {meeting && <button key={meeting.id} type="button" className={`meeting ${meeting.side}`} onClick={() => onCouncil(meeting.id)}><i aria-hidden="true" />{meeting.name}</button>}
          <i className="passed" aria-hidden="true" style={{ transform: `scaleX(${Math.min(1, Math.max(0, (t - start) / (end - start)))})` }} />
        </div>
      )}
      <section className="timeline" aria-label="Timeline">
        <button type="button" className="play" aria-label={playing ? "Pause" : "Play the years"} onClick={onPlay}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">{playing ? <path d="M4 3h3.6v12H4zM10.4 3H14v12h-3.6z" /> : <path d="M4.5 2.4 15.4 9 4.5 15.6z" />}</svg>
        </button>
        <div className="moment">
          <b>{t === null ? `${FIRST_YEAR} to 1368` : yearText(t)}</b>
          {t === null && <span>All years shown together</span>}
        </div>
        <div className="transport">
          <div className="events">
            <button type="button" aria-label="Previous event" title="Previous event" disabled={previous === undefined} onClick={() => onEvent(previous!)}><svg width="15" height="15" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3h2.4v12H3zM15 3v12L6.4 9z" /></svg></button>
            <button type="button" disabled={next === undefined} onClick={() => onEvent(next!)}>Next event<svg width="15" height="15" viewBox="0 0 18 18" aria-hidden="true"><path d="M12.6 3H15v12h-2.4zM3 3v12l8.6-6z" /></svg></button>
          </div>
          <div className="speed" role="group" aria-label="Playback speed">
            {SPEEDS.map((s) => <button key={s.rate} type="button" aria-pressed={speed === s.rate} onClick={() => onSpeed(s.rate)}>{s.label}</button>)}
          </div>
        </div>
        <button type="button" className="all" aria-pressed={t === null} onClick={onAll}>All years</button>
        <div className="years">
          <div className="stays" aria-hidden="true">
            {route.filter((s) => s.time.to > FIRST_YEAR).map((s) => (
              <i key={s.claim.id} title={`${s.place.name}, ${s.time.label}`} className={now === s && t! <= s.time.to ? "now" : undefined} style={{ left: at(Math.max(FIRST_YEAR, s.time.from)), width: `calc(${at(s.time.to)} - ${at(Math.max(FIRST_YEAR, s.time.from))})` }} />
            ))}
          </div>
          <input type="range" aria-label="Year" min={FIRST_YEAR} max={LAST_YEAR - 0.01} step={0.02} value={t ?? LAST_YEAR - 0.01} aria-valuetext={t === null ? "All years" : yearText(t)} className={t === null ? "idle" : undefined} onChange={(e) => onTime(Number(e.target.value))} />
          {councils.map((c) => (
            <button key={c.id} type="button" className={`mark ${c.side}${rowOf.get(c.id) ? " low" : ""}${t !== null && t < c.time.from ? " ahead" : ""}`} style={{ left: at(c.time.from) }} aria-label={`${c.name}, ${c.time.label}`} title={c.name} onClick={() => onCouncil(c.id)} />
          ))}
          <div className="ticks" aria-hidden="true">{[1330, 1340, 1350, 1360].map((y) => <span key={y} style={{ left: at(y) }}>{y}</span>)}</div>
        </div>
      </section>
    </>
  );
}

const ASSESSMENT: Record<Claim["assessment"], string> = {
  attested: "", strongly_supported: "", inferred: "Inferred", disputed: "Disputed", uncertain: "Uncertain", unverified: "Not verified",
};
const ACCESS: Record<Evidence["access"], string> = { read: "", cited_via: "", catalogue_only: "Not opened.", legacy_unchecked: "Page not reopened." };

function Proof({ claim, plain = false }: { claim: Claim; plain?: boolean }) {
  return (
    <>
      {!plain && claim.evidence.map((e, i) => <p key={i}>{e.says}</p>)}
      {claim.interpretation && <p className="reasoning">{claim.interpretation}</p>}
      <p className="proof">
        {ASSESSMENT[claim.assessment] && <em>{ASSESSMENT[claim.assessment]}</em>}
        {claim.evidence.map((e, i) => <span key={i} title={sources.get(e.source)!.citation}>{sources.get(e.source)!.short}{e.locator && `, ${e.locator}`}. {ACCESS[e.access]}</span>)}
      </p>
    </>
  );
}

function PersonPanel({ person, t, onSelect, onTime }: { person: Person; t: number | null; onSelect: (s: Selection) => void; onTime: (t: number) => void }) {
  const self = person.id === PALAMAS;
  return (
    <article>
      <header className="who">
        <span className={`medallion ${standing(person.id)}`}>{self ? <img src={portrait} alt="Icon of St Gregory Palamas" /> : <i aria-hidden="true">{monogram(person.id)}</i>}</span>
        <div>
          <h2>{self ? "St Gregory Palamas" : person.name}</h2>
          <p>{person.role}</p>
          <p>{person.years}</p>
        </div>
      </header>
      {self && <p>The year of death is disputed. <a href="./palamas-death-date.html">See the evidence</a></p>}
      {kinds.map((k) => {
        const own = person.links.filter((l) => l.kind === k.id);
        return own.length > 0 && (
          <section key={k.id}>
            <h3><Stroke kind={k.id} />{k.label}</h3>
            <ul className="links">{own.map((l) => <LinkRow key={l.id} link={l} from={person.id} dim={!isOn(l.time, t)} onSelect={onSelect} />)}</ul>
          </section>
        );
      })}
      <section>
        <h3>{self ? "His journey" : "Where"}</h3>
        <ol className="stays-list">{person.stays.map((s) => <StayRow key={s.claim.id} stay={s} now={t !== null && isOn(s.time, t)} onTime={onTime} />)}</ol>
      </section>
      {self && (
        <section>
          <h3>Another dating</h3>
          <p>{disputes.get("dispute:palamas-enters-thessalonica")!.summary}</p>
          <p>The map follows autumn 1350, the reading the contemporary historian Gregoras supports best.</p>
          <ol className="stays-list">{alternatives.map((s) => <StayRow key={s.claim.id} stay={s} now={false} />)}</ol>
        </section>
      )}
    </article>
  );
}

function LinkRow({ link, from, dim, onSelect }: { link: Link; from: string; dim: boolean; onSelect: (s: Selection) => void }) {
  const out = link.from === from;
  const other = out ? link.to : link.from;
  const phrase = out ? link.label : link.inverse;
  return (
    <li className={dim ? "dim" : undefined}>
      <details>
        <summary>
          <span>{phrase[0]!.toUpperCase() + phrase.slice(1)}</span>
          <b>{nameOf(other)}</b>
          <span className="when">{link.time.label}</span>
        </summary>
        <Proof claim={link.claim} />
        <button type="button" className="plain" onClick={() => onSelect({ type: "person", id: other })}>Go to {nameOf(other)}</button>
      </details>
    </li>
  );
}

function StayRow({ stay, now, onTime }: { stay: Stay; now: boolean; onTime?: (t: number) => void }) {
  const first = Math.max(FIRST_YEAR, stay.time.from);
  return (
    <li className={now ? "now" : undefined}>
      <details>
        <summary><b>{stay.place.name}</b><span className="when">{stay.time.label}</span></summary>
        <Proof claim={stay.claim} />
        {stay.place.tier !== "A" && <p className="reasoning">Location: {stay.place.basis}</p>}
        {onTime && stay.time.to > FIRST_YEAR && <button type="button" className="plain" onClick={() => onTime((first + stay.time.to) / 2)}>Show this time on the map</button>}
      </details>
    </li>
  );
}

const SIGNS: [Signer["sign"], string][] = [["signed", "Signed"], ["later", "Added their names later"], ["voted", "Gave a vote"], ["present", "Present, did not sign"], ["opposed", "Opposed to Palamas"]];

function CouncilPanel({ council: c }: { council: Council }) {
  const missing = c.signers.filter((s) => !s.at).length;
  return (
    <article>
      <header>
        <p className={`side ${c.side}`}>{c.side === "for" ? "Upheld Palamas" : "Went against Palamas"}</p>
        <h2>{c.name}</h2>
        <p>{c.time.label}, {c.place.name}</p>
      </header>
      <p className="lead">{c.outcome}</p>
      <section>
        <h3>Presiding</h3>
        <p>{c.presided}</p>
        <Proof claim={c.claim} />
        {c.id === "event:constantinople-1351" && <p><a href="./constantinople-1351.html">Open the full council page</a></p>}
      </section>
      <section>
        <h3>Names</h3>
        {c.signatureNote && <p>{c.signatureNote}</p>}
        {missing > 0 && <p className="reasoning">{missing} of these has no known location and is not on the map.</p>}
        {SIGNS.map(([sign, label]) => {
          const own = c.signers.filter((s) => s.sign === sign);
          return own.length > 0 && (
            <details key={sign} open={c.signers.length < 20 || sign === "signed" || sign === "later"} className="names">
              <summary>{label} <span>{own.length}</span></summary>
              <ul>{own.map((s) => <li key={s.id}><b>{s.see}</b> {s.name}{s.rank === "Official" && ", official"}</li>)}</ul>
            </details>
          );
        })}
      </section>
    </article>
  );
}

function SeePanel({ see, onSelect }: { see: See; onSelect: (s: Selection) => void }) {
  const held = councils.filter((c) => see.entries.some((e) => e.council === c));
  return (
    <article>
      <header>
        <h2>{see.name}</h2>
        <p>{see.tier === "A" ? "Location certain" : see.tier === "B" ? "Location probable" : "Location approximate"}</p>
      </header>
      {held.map((c) => (
        <section key={c.id}>
          <h3><button type="button" className="plain" onClick={() => onSelect({ type: "council", id: c.id })}>{c.name}</button></h3>
          <ul className="entries">
            {see.entries.filter((e) => e.council === c).map(({ signer }) => (
              <li key={signer.id}><b>{signer.name}</b>, {signer.see}. {SIGNS.find(([s]) => s === signer.sign)![1]}.
                {signer.note && <p>{signer.note}</p>}
                <p className="proof">{signer.locator}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}

function Intro() {
  return (
    <article>
      <header><h2>One map</h2></header>
      <p className="lead">Nine councils between 1341 and 1368 argued over the teaching of Gregory Palamas. This map holds the councils, the people around him and the road he travelled.</p>
      <p>Click a face, a dot or a council. Press play to watch the years pass.</p>
      <p>Every record names its source and page. All of them are still under review.</p>
      <p>Faces are letters where no portrait has been chosen. They fan out around the place they belong to, and a thin line leads back to it.</p>
      <p className="proof">Relief: Terrain Tiles on AWS (Mapzen and its data providers). Coasts and rivers: Natural Earth.</p>
    </article>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><Atlas /></StrictMode>);
