import { StrictMode, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./fonts";
import "./style.css";
import "./atlas.css";
import {
  against, alternatives, beginnings, councilById, councils, disputes, find, FIRST_YEAR, ideas, institutions, isOn, KIND, kinds, LAST_YEAR, life, nameOf, PALAMAS, personById, route, sees, sources, ties, topicById, works, worksAt,
  type Acts, type Beginning, type Council, type Kind, type Link, type Person, type Point, type See, type Selection, type Signer, type Stay, type Tie, type Titled, type Topic, type Work,
} from "./atlas-data";
import { read, same, start, write, type Scene, type Spot } from "./address";
import { BaseMap, spotOf, type Box, type Padding, type Target, type View } from "./BaseMap";
import { Constellation, monogram, type Shown } from "./Constellation";
import { strength } from "./meetings";
import { ring, standing, stepsOf, turned } from "./standing";
import type { Claim, Evidence } from "./schema";
import { advance, nextEvent, previousEvent, SPEEDS } from "./playback";
import { SiteBar } from "./SiteBar";

const HOME: Target = { bounds: [22, 38.8, 32.4, 42.2], maxZoom: 7.6 };

/* Where the map goes when something is opened by name or by link. */
function targetOf(s: Selection | null): Target | undefined {
  if (s?.type === "council") {
    const c = councilById.get(s.id)!;
    return { bounds: around([{ lon: c.place.lon!, lat: c.place.lat! }, ...c.signers.flatMap((x) => x.at ?? [])]), maxZoom: 7.4 };
  }
  const place = s?.type === "see" ? sees.find((x) => x.id === s.id)! : s?.type === "institution" ? (topicById.get(s.id)!.place as { lon: number; lat: number }) : undefined;
  if (place) return { bounds: around([place]), maxZoom: s!.type === "see" ? 7.4 : 8.6 };
  /* Someone far to the south of the others, as in Cyprus, is shown together with Palamas. */
  const far = s?.type === "person" ? personById.get(s.id)!.home.place : undefined;
  if (far && far.lat! < 37.5) return { bounds: around([far as Point, personById.get(PALAMAS)!.home.place as Point]), maxZoom: 7.4 };
  return s?.type === "idea" ? { ...HOME } : undefined;
}
const titleOf = (s: Selection | null) => (!s ? "the map" : s.type === "see" ? sees.find((x) => x.id === s.id)!.name : nameOf(s.work ?? s.id));
interface Origin { name: string; address: string }
const originOf = () => (history.state as { from?: Origin } | null)?.from;

function Atlas() {
  const [arrival] = useState(() => read(location.hash));
  const [first] = useState<Scene>(() => arrival ?? { ...start(), selection: null });
  const [lost, setLost] = useState(!arrival);
  const [t, setT] = useState(first.t);
  const [beginning, setBeginning] = useState(first.beginning);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [selection, setSelection] = useState(first.selection);
  const [target, setTarget] = useState<Target>(() => (first.spot ? { spot: first.spot } : targetOf(first.selection) ?? HOME));
  const [shown, setShown] = useState<Shown>(first.shown);
  const small = useMedia("(max-width: 860px)");
  const short = useMedia("(max-width: 860px) and (max-height: 720px)");
  /* Too narrow to read the panel and watch the map at once. */
  const tight = useMedia("(max-width: 1180px)");
  const low = useMedia("(max-height: 780px)");
  const [layersOpen, setLayersOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(() => lost || (location.hash ? !!first.selection : !matchMedia("(max-width: 860px)").matches));
  const view = useRef<View | null>(null);
  const spot = () => (view.current ? spotOf(view.current) : undefined);

  /* The address follows the screen. Opening something new adds a step to the browser's history; a change of time or of layers rewrites the current step. */
  const [origin, setOrigin] = useState(originOf);
  const scene = useRef<Scene>(first);
  const own = useRef<string>("");
  useEffect(() => {
    const before = scene.current;
    scene.current = { selection, t, beginning, shown };
    const address = write(scene.current);
    if (!same(before.selection, selection)) {
      const from = { name: titleOf(before.selection), address: write(before) };
      history.replaceState({ ...history.state, spot: spot() }, "", `#${from.address}`);
      own.current = address;
      location.hash = address;
      history.replaceState({ from }, "");
      setOrigin(from);
      setLost(false);
    } else if (!playing && !lost) {
      const wait = setTimeout(() => {
        if (location.hash.slice(1) !== address) history.replaceState(history.state, "", address === write(start()) && !location.hash ? location.href : `#${address}`);
      }, 250);
      return () => clearTimeout(wait);
    }
  }, [selection, t, beginning, shown, playing, lost]);

  const show = useCallback((next: Scene | undefined, where?: Spot) => {
    const s = next ?? { ...start(), selection: null };
    scene.current = s;
    setPlaying(false);
    setLost(!next);
    setSelection(s.selection);
    setT(s.t);
    setBeginning(s.beginning);
    setShown(s.shown);
    setPanelOpen(!next || !!s.selection);
    setTarget(where ?? s.spot ? { spot: (where ?? s.spot)! } : targetOf(s.selection) ?? { ...HOME });
  }, []);
  useEffect(() => {
    const arrive = () => {
      const address = location.hash.slice(1);
      if (address === own.current) return void (own.current = "");
      own.current = "";
      setOrigin(originOf());
      show(read(address), (history.state as { spot?: Spot } | null)?.spot);
    };
    window.addEventListener("hashchange", arrive);
    return () => window.removeEventListener("hashchange", arrive);
  }, [show]);
  const goBack = () => {
    const was = location.hash;
    history.back();
    /* Inside another page the browser may not step back. The way back is then taken from the address. */
    setTimeout(() => { if (origin && location.hash === was) show(read(origin.address)); }, 600);
  };

  const padding = useMemo((): Padding => (small ? { left: 62, right: 50, top: t === null ? 60 : short ? 330 : 290, bottom: short ? 150 : t === null ? 190 : 225 } : { left: 300, right: panelOpen ? 410 : 60, top: 60, bottom: t === null || low ? 155 : 195 }), [small, short, low, panelOpen, t === null]);

  const select = useCallback((s: Selection, travel = false) => {
    setSelection(s);
    setPanelOpen(true);
    setLayersOpen(false);
    if (s.type === "council") {
      const c = councilById.get(s.id)!;
      setT((now) => (now !== null && now < c.time.from ? c.time.to : now));
    }
    const to = s.type === "see" && !travel ? undefined : targetOf(s);
    if (to) setTarget(to);
  }, []);
  const clear = useCallback(() => {
    setSelection((s) => {
      if (s?.type === "council" || (s?.type === "person" && targetOf(s))) setTarget({ ...HOME });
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
      setT((v) => Math.min(LAST_YEAR - 0.01, advance(v ?? beginnings[0].at, passed * speed)));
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

  /* A moment before the left edge of the timeline moves that edge back to his birth. */
  const moveTo = (moment: number) => {
    setT(moment);
    if (moment < beginning.from) setBeginning(beginnings[0]);
  };
  const goTo = useCallback((moment: number) => {
    setPlaying(false);
    moveTo(moment);
    if (small && t === null) setTarget({ ...HOME });
  }, [small, t === null, beginning]);
  return (
    <div className="atlas">
      <SiteBar page="atlas" />
      <main>
        <h1 className="visually-hidden">Gregory Palamas and the Palamite councils, on one map</h1>
        <BaseMap target={target} padding={padding} seen={view} onBackground={clear}>
          {(view) => <Constellation view={view} t={t} shown={shown} selection={selection} onSelect={select} />}
        </BaseMap>
        <div className="search-dock">
          <Search onPick={({ type, id, work }) => select({ type, id, work }, true)} />
          <button type="button" className="layers-button" aria-expanded={layersOpen} onClick={() => { setLayersOpen(!layersOpen); setPanelOpen(false); }}>Layers</button>
        </div>
        <Layers open={layersOpen} t={t} shown={shown} setShown={setShown} current={selection} onSelect={select} onHome={() => setTarget({ ...HOME })} />
        {panelOpen && (
          <aside className="panel" aria-label="Details">
            <button type="button" className="close" aria-label="Close details" onClick={clear}>×</button>
            <div className="ways">
              {origin && <button type="button" className="back" onClick={goBack}><svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true"><path d="M8.5 2 3.5 7l5 5" /></svg><span>Back to {origin.name}</span></button>}
              <CopyLink link={() => write({ selection, t, beginning, shown, spot: spot() })} />
            </div>
            {selection?.type === "person" ? <PersonPanel key={selection.id + (selection.work ?? "")} person={personById.get(selection.id)!} work={selection.work} t={t} onSelect={select} onTime={goTo} />
              : selection?.type === "council" ? <CouncilPanel key={selection.id} council={councilById.get(selection.id)!} onSelect={select} />
              : selection?.type === "see" ? <SeePanel key={selection.id} see={sees.find((s) => s.id === selection.id)!} onSelect={select} />
              : selection ? <TopicPanel key={selection.id} topic={topicById.get(selection.id)!} t={t} onSelect={select} />
              : <Intro lost={lost} onSelect={select} />}
          </aside>
        )}
        <Timeline t={t} beginning={beginning} onBeginning={(b) => { setPlaying(false); setBeginning(b); setT(b.at); if (tight) setPanelOpen(false); }} playing={playing} speed={speed} onSpeed={setSpeed} onTime={goTo} onAll={() => { setPlaying(false); setT(null); }} onCouncil={(id) => select({ type: "council", id })} onWork={(work) => select({ type: "person", id: PALAMAS, work })}
          onEvent={(moment) => {
            moveTo(moment);
            if (t === null) setTarget({ ...HOME });
            if (tight) setPanelOpen(false);
          }}
          onPlay={() => {
            if (playing) return setPlaying(false);
            if (t === null || t >= LAST_YEAR - 0.05) setT(beginning.at);
            if (t === null) setTarget({ ...HOME });
            if (tight) setPanelOpen(false);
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

function CopyLink({ link }: { link: () => string }) {
  const [state, setState] = useState<{ said: string; text?: string }>({ said: "Copy link" });
  const copy = async () => {
    /* A preview inside another page names its public address here. */
    const home = document.querySelector<HTMLMetaElement>('meta[name="atlas-address"]')?.content ?? location.href.replace(/#.*/, "");
    const text = `${home}#${link()}`;
    try {
      await navigator.clipboard.writeText(text);
      setState({ said: "Link copied" });
      setTimeout(() => setState({ said: "Copy link" }), 2200);
    } catch {
      setState({ said: "Copy link", text });
    }
  };
  return (
    <>
      <button type="button" className="copy" onClick={copy} aria-live="polite">{state.said}</button>
      {state.text && <input readOnly aria-label="Link to this view" value={state.text} ref={(e) => e?.select()} />}
    </>
  );
}

function Search({ onPick }: { onPick: (s: Selection) => void }) {
  const [query, setQuery] = useState("");
  const hits = find(query);
  return (
    <form className="find" role="search" onSubmit={(e) => { e.preventDefault(); if (hits[0]) { onPick(hits[0]); setQuery(""); } }}>
      <input type="search" aria-label="Find a person, council, idea, work or place" placeholder="Person, council, idea, work" value={query} onChange={(e) => setQuery(e.target.value)} />
      {query.trim() && (
        <ul>
          {hits.map((h) => (
            <li key={h.type + h.id + (h.work ?? "")}><button type="button" onClick={() => { onPick(h); setQuery(""); }}>{h.name}<span>{h.detail}</span></button></li>
          ))}
          {!hits.length && <li className="none">Nothing on this map matches.</li>}
        </ul>
      )}
    </form>
  );
}

interface LayersProps { open: boolean; t: number | null; shown: Shown; setShown: (f: (s: Shown) => Shown) => void; current: Selection | null; onSelect: (s: Selection) => void; onHome: () => void }

function Layers({ open, t, shown, setShown, current, onSelect, onHome }: LayersProps) {
  const flip = <T,>(set: Set<T>, item: T) => { const next = new Set(set); if (!next.delete(item)) next.add(item); return next; };
  const byHand = shown.councils;
  const every = (on: boolean) => byHand.size === councils.length && councils.every((c) => byHand.get(c.id) === on);
  const setAll = (on?: boolean) => setShown((s) => ({ ...s, councils: new Map(on === undefined ? [] : councils.map((c) => [c.id, on])) }));
  return (
    <section className={open ? "layers open" : "layers"} aria-label="Layers">
      <h2>Saint network</h2>
      <ul>
        {kinds.map((k) => (
          <li key={k.id}>
            <label><input type="checkbox" role="switch" checked={shown.kinds.has(k.id)} onChange={() => setShown((s) => ({ ...s, kinds: flip(s.kinds, k.id as Kind) }))} />
              <Stroke kind={k.id} />{k.label}</label>
          </li>
        ))}
        <li>
          <label><input type="checkbox" role="switch" checked={shown.journey} onChange={() => setShown((s) => ({ ...s, journey: !s.journey }))} />
            <Stroke kind="journey" />Palamas's journey</label>
        </li>
        <li>
          <label><input type="checkbox" role="switch" checked={shown.letters} onChange={() => setShown((s) => ({ ...s, letters: !s.letters }))} />
            <Stroke kind="letter" />His letters</label>
        </li>
      </ul>
      <p className="hint">Rings follow the timeline. A grey ring means no side taken yet, and a faint one that the link has ended.</p>
      <h2>Councils</h2>
      <div className="which" role="group" aria-label="Which councils to show">
        <button type="button" aria-pressed={byHand.size === 0} onClick={() => setAll()}>By date</button>
        <button type="button" aria-pressed={every(true)} onClick={() => setAll(true)}>All</button>
        <button type="button" aria-pressed={every(false)} onClick={() => setAll(false)}>None</button>
      </div>
      <p className="hint">Each council and its bishops appear around its date, unless you switch it yourself.</p>
      <ul className="council-list">
        {councils.map((c) => (
          <li key={c.id} className={c.side}>
            <input type="checkbox" role="switch" aria-label={`Show ${c.name}`} checked={strength(byHand, c, t) > 0} onChange={(e) => { const on = e.target.checked; setShown((s) => ({ ...s, councils: new Map(s.councils).set(c.id, on) })); }} />
            <button type="button" className="plain" aria-current={current?.id === c.id || undefined} onClick={() => onSelect({ type: "council", id: c.id })}>{c.short}</button>
            <span>{c.signers.length ? `${c.signers.length} names` : "no list"}</span>
          </li>
        ))}
      </ul>
      <h2>Ideas</h2>
      <ul className="names-list">{ideas.map((i) => <li key={i.id}><button type="button" className="plain" aria-current={current?.id === i.id || undefined} onClick={() => onSelect({ type: "idea", id: i.id })}>{i.short}</button></li>)}</ul>
      <details open={current?.type === "institution" || undefined}>
        <summary><h2>Institutions</h2><span>{institutions.length}</span></summary>
        <label><input type="checkbox" role="switch" checked={shown.institutions} onChange={() => setShown((s) => ({ ...s, institutions: !s.institutions }))} />Show on the map</label>
        <ul className="names-list">{institutions.map((i) => <li key={i.id}><button type="button" className="plain" aria-current={current?.id === i.id || undefined} onClick={() => onSelect({ type: "institution", id: i.id })}>{i.short}</button></li>)}</ul>
      </details>
      <p className="key"><i className="for" /> upheld Palamas <i className="against" /> went against him</p>
      <p className="key">The dotted road joins the places he is known to have been. The way between them is not recorded.</p>
      <p className="key">Round dot: place certain. Square: probable. Open diamond: approximate.</p>
      <button type="button" className="plain" onClick={onHome}>Back to the Aegean view</button>
    </section>
  );
}

const Stroke = ({ kind }: { kind: Kind | "journey" | "letter" }) => <svg className="stroke" width="30" height="10" aria-hidden="true"><path className={kind} d="M1 7Q15 0 29 5" /></svg>;

/* Councils close together in time take turns on two rows. Those that would still touch are moved apart a little, so each can be clicked. */
function markSeats(years: number): Map<string, { row: number; at: number }> {
  const least = years / 46;
  const rows: { id: string; at: number }[][] = [[], []];
  for (const c of councils) {
    const [top, low] = rows.map((r) => r.at(-1)?.at ?? 0) as [number, number];
    rows[c.time.from - top >= least || top <= low ? 0 : 1]!.push({ id: c.id, at: c.time.from });
  }
  for (const row of rows)
    for (let round = 0; round < 40; round++)
      row.forEach((m, i) => {
        const short = i ? least - (m.at - row[i - 1]!.at) : 0;
        if (short > 0) { m.at += short / 2; row[i - 1]!.at -= short / 2; }
      });
  return new Map(rows.flatMap((row, i) => row.map((m) => [m.id, { row: i, at: m.at }] as const)));
}
const seats = new Map(beginnings.map((b) => [b.id, markSeats(LAST_YEAR - b.from)]));

const yearText = (t: number) => {
  const month = new Date(2000, Math.floor((t % 1) * 12), 1).toLocaleString("en", { month: "long" });
  return `${month} ${Math.floor(t)}`;
};

interface TimelineProps { t: number | null; beginning: Beginning; onBeginning: (b: Beginning) => void; playing: boolean; speed: number; onSpeed: (rate: number) => void; onTime: (t: number) => void; onEvent: (t: number) => void; onAll: () => void; onPlay: () => void; onCouncil: (id: string) => void; onWork: (id: string) => void }

function Timeline({ t, beginning, onBeginning, playing, speed, onSpeed, onTime, onEvent, onAll, onPlay, onCouncil, onWork }: TimelineProps) {
  const from = beginning.from;
  const at = (year: number) => `${((year - from) / (LAST_YEAR - from)) * 100}%`;
  const now = t === null ? undefined : route.findLast((s) => s.time.from <= t);
  const ahead = route.find((s) => t !== null && s.time.from > t) ?? route.at(-1)!;
  const here = now && t! <= now.time.to ? now : undefined;
  const after = t !== null && t > route.at(-1)!.time.to;
  const still = !here && ahead.place === now?.place;
  const title = after ? "After his death" : here ? here.place.name : still ? ahead.place.name : `On the way to ${ahead.place.name}`;
  const next = nextEvent(t ?? from);
  const previous = t === null ? undefined : previousEvent(t);
  /* A council stays on the card for three months after it opens, or until the next one. */
  const meeting = t === null ? undefined : councils.findLast((c) => c.time.from <= t && t <= c.time.from + 0.25);
  const writing = t === null ? [] : worksAt(t);
  const start = here ? here.time.from : now?.time.to ?? from;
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
          <b>{t === null ? `${from} to 1368` : yearText(t)}</b>
          <div className="begin" role="group" aria-label="Where the timeline begins"><span>Start at</span>
            {beginnings.map((b) => <button key={b.id} type="button" className="plain" aria-pressed={b === beginning} onClick={() => onBeginning(b)}>{b.label}</button>)}
          </div>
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
        {t !== null && (
          <div className="writing">
            <Quill />
            {writing.length === 0 && <p>No writing is dated to this moment.</p>}
            {writing.length > 0 && <ul aria-label="What he was writing">{writing.map((w) => <li key={w.id}><button type="button" onClick={() => onWork(w.id)}>{w.name} <small>{w.time.label}</small></button></li>)}</ul>}
            {writing.length > 1 && <button type="button" className="plain" onClick={() => onWork(writing[0]!.id)}>All {writing.length}</button>}
          </div>
        )}
        <div className="years">
          <div className="stays" aria-hidden="true">
            {route.filter((s) => s.time.to > from).map((s) => (
              <i key={s.claim.id} title={`${s.place.name}, ${s.time.label}`} className={now === s && t! <= s.time.to ? "now" : undefined} style={{ left: at(Math.max(from, s.time.from)), width: `calc(${at(s.time.to)} - ${at(Math.max(from, s.time.from))})` }} />
            ))}
          </div>
          <input type="range" aria-label="Year" min={from} max={LAST_YEAR - 0.01} step={0.02} value={t ?? LAST_YEAR - 0.01} aria-valuetext={t === null ? "All years" : yearText(t)} className={t === null ? "idle" : undefined} onChange={(e) => onTime(Number(e.target.value))} />
          {councils.map((c) => (
            <button key={c.id} type="button" className={`mark ${c.side}${seats.get(beginning.id)!.get(c.id)!.row ? " low" : ""}${t !== null && t < c.time.from ? " ahead" : ""}`} style={{ left: at(seats.get(beginning.id)!.get(c.id)!.at) }} aria-label={`${c.name}, ${c.time.label}`} title={c.name} onClick={() => onCouncil(c.id)} />
          ))}
          <div className="pages" aria-hidden="true">
            {works.map((w) => <i key={w.id} className={writing.includes(w) ? "now" : undefined} style={{ left: at(w.time.from), width: `calc(${at(w.time.to)} - ${at(w.time.from)})` }} />)}
            <span style={from < 1330 ? { right: `calc(100% - ${at(1331.4)})` } : { left: at(1358.3) }}>His writings</span>
          </div>
          <div className="ticks" aria-hidden="true">{[1300, 1310, 1320, 1330, 1340, 1350, 1360].filter((y) => y >= from).map((y) => <span key={y} style={{ left: at(y) }}>{y}</span>)}</div>
        </div>
      </section>
    </>
  );
}

const Quill = () => <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M15 1C9 1 4.6 4.4 3.6 10L1.4 14.6l1 .4 1.9-3.7C10 11.4 14 7.6 15 1Z" /></svg>;

const ASSESSMENT: Record<Claim["assessment"], string> = {
  attested: "", strongly_supported: "", inferred: "Inferred", disputed: "Disputed", uncertain: "Uncertain", unverified: "Not verified",
};
const ACCESS: Record<Evidence["access"], string> = { read: "", cited_via: "", catalogue_only: "Not opened.", legacy_unchecked: "Page not reopened." };

function Proof({ claim, plain = false }: { claim: Claim; plain?: boolean }) {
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
      </p>
      {cited && <ul className="citations">{[...new Set(claim.evidence.flatMap((e) => [e.source, ...(e.via ? [e.via.source] : [])]))].map((s) => <li key={s}>{sources.get(s)!.citation}</li>)}</ul>}
    </>
  );
}

/* The parts of his journey that scholars date differently. The other dates are listed under the journey. */
const DATINGS = [
  { dispute: "dispute:palamas-enters-athos", follows: "The map follows March 1320. If he came earlier, his first years on Athos move with it." },
  { dispute: "dispute:palamas-enters-thessalonica", follows: "The map follows autumn 1350, the reading the contemporary historian Gregoras supports best." },
];

function PersonPanel({ person, work, t, onSelect, onTime }: { person: Person; work?: string; t: number | null; onSelect: (s: Selection) => void; onTime: (t: number) => void }) {
  const self = person.id === PALAMAS;
  const stand = standing(person.id, t);
  const steps = stepsOf(person.id);
  return (
    <article>
      <header className="who">
        <span className={`medallion ${ring(stand)}`}>{person.portrait ? <img src={person.portrait.face} alt="" /> : <i aria-hidden="true">{monogram(person.id)}</i>}</span>
        <div>
          <h2>{self ? "St Gregory Palamas" : person.name}</h2>
          <p>{person.role}</p>
          <p>{person.years}</p>
        </div>
      </header>
      {t !== null && !self && <p className={`stance ${ring(stand)}`}><span>{Math.floor(t)}, toward Palamas</span><b>{stand.text}</b></p>}
      {person.portrait && (
        <details className="portrait" key={person.id}>
          <summary>See the whole portrait</summary>
          <figure>
            <img src={person.portrait.full} loading="lazy" alt={`Modern illustration of ${person.name}`} />
            <figcaption>Modern illustration. {person.portrait.note}</figcaption>
          </figure>
        </details>
      )}
      {self && <p>The year of death is disputed. <a href="./palamas-death-date.html">See the evidence</a></p>}
      {self && <Life t={t} onTime={onTime} onSelect={onSelect} />}
      {self && <Writings open={work} t={t} onTime={onTime} onSelect={onSelect} />}
      {self && <Turns t={t} onTime={onTime} onSelect={onSelect} />}
      {steps.length > 0 && (
        <section className="steps">
          <h3>{steps.length > 1 ? "How they stood to Palamas over time" : "Link with Palamas"}</h3>
          <ol className="links">
            {steps.map((l) => (
              <li key={l.id} className={t === null ? undefined : l === stand.link ? "now" : "dim"}>
                <LinkBody link={l} from={person.id} title={l.claim.stance!.now} onSelect={onSelect} onTime={onTime} />
                {l.claim.stance!.after && <p className="after">Then: {l.claim.stance!.after}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}
      {kinds.map((k) => {
        const own = person.links.filter((l) => l.kind === k.id && !steps.includes(l));
        return own.length > 0 && (
          <section key={k.id}>
            <h3><Stroke kind={k.id} />{k.label}</h3>
            <ul className="links">{own.map((l) => <li key={l.id} className={isOn(l.time, t) ? undefined : "dim"}><LinkBody link={l} from={person.id} onSelect={onSelect} /></li>)}</ul>
          </section>
        );
      })}
      {[{ title: "Ideas", type: "idea" as const, set: ideas }, { title: "Institutions", type: "institution" as const, set: institutions }].map(({ title, type, set }) => {
        const own = ties.filter((x) => x.person === person.id && set.some((i) => i.id === x.topic));
        return own.length > 0 && (
          <section key={title}>
            <h3>{title}</h3>
            <ul className="links">{own.map((x) => <TieRow key={x.id} tie={x} t={t} phrase={x.label} name={nameOf(x.topic)} onGo={() => onSelect({ type, id: x.topic })} />)}</ul>
          </section>
        );
      })}
      <section>
        <h3>{self ? "His journey" : "Where"}</h3>
        <ol className="stays-list">{person.stays.map((s) => <StayRow key={s.claim.id} stay={s} now={t !== null && isOn(s.time, t)} onTime={onTime} />)}</ol>
      </section>
      {self && DATINGS.map(({ dispute, follows }) => (
        <section key={dispute}>
          <h3>{disputes.get(dispute)!.title}</h3>
          <p>{disputes.get(dispute)!.summary}</p>
          <p>{follows}</p>
          <ol className="stays-list">{alternatives.filter((s) => s.claim.dispute === dispute).map((s) => <StayRow key={s.claim.id} stay={s} now={false} />)}</ol>
        </section>
      ))}
    </article>
  );
}

/* His life in chapters, each paragraph with the page it rests on. */
function Life({ t, onTime, onSelect }: { t: number | null; onTime: (t: number) => void; onSelect: (s: Selection) => void }) {
  const [brief, ...chapters] = life;
  return (
    <section className="life">
      <h3>His life</h3>
      {brief!.claims.map((c) => <div key={c.id} className="statement"><Proof claim={c} /></div>)}
      <div className="chapters">
        {chapters.map((c) => (
          <details key={c.title} className={`names${c.time && t !== null && isOn(c.time, t) ? " now" : ""}`}>
            <summary><b>{c.title}</b>{c.time && <span className="when">{c.time.label}</span>}</summary>
            {c.claims.map((x) => <div key={x.id} className="statement"><Proof claim={x} /></div>)}
            <Chips items={c.mentions.map((m) => ({ id: m.to.id, name: m.name, go: () => onSelect(m.to) }))} label="See" />
            {c.at && <button type="button" className="plain" onClick={() => onTime(c.at!)}>Show this time on the map</button>}
          </details>
        ))}
      </div>
    </section>
  );
}

const SHELVES: { title: string; holds: Work[] }[] = [
  { title: "Letters", holds: works.filter((w) => w.kind === "letter") },
  { title: "Treatises and other works", holds: works.filter((w) => w.kind !== "letter" && w.kind !== "homily") },
  { title: "Homilies with a date", holds: works.filter((w) => w.kind === "homily") },
];

function Writings({ open, t, onTime, onSelect }: { open?: string; t: number | null; onTime: (t: number) => void; onSelect: (s: Selection) => void }) {
  /* A work picked on the card or in the search is opened and brought into view. */
  const show = useCallback((row: HTMLLIElement | null) => row?.scrollIntoView({ block: "center" }), []);
  return (
    <section>
      <h3><Quill />His writings</h3>
      {SHELVES.map(({ title, holds }) => (
        <details key={title} className="names shelf" open={holds.some((w) => w.id === open)}>
          <summary>{title} <span>{holds.length}</span></summary>
          {title.startsWith("Homilies") && <p className="reasoning">Sixty-three homilies survive. Only these can be dated closely. For three more, Homilies 6, 19 and 40, only a latest date is known, so they are left out.</p>}
          <ul>
            {holds.map((w) => (
              <li key={w.id} ref={w.id === open ? show : undefined} className={t !== null && isOn(w.time, t) ? "now" : undefined}>
                <details open={w.id === open}>
                  <summary><b>{w.name}</b><span className="when">{w.time.label}</span></summary>
                  <p>{w.about}</p>
                  {w.to && <p>To {w.to}.</p>}
                  <Chips items={ideas.filter((i) => i.works.includes(w)).map((i) => ({ id: i.id, name: i.short, go: () => onSelect({ type: "idea", id: i.id }) }))} label="On" />
                  <Proof claim={w.claim} />
                  <button type="button" className="plain" onClick={() => onTime(Math.max(FIRST_YEAR, w.time.from) + 0.005)}>Show this moment</button>
                </details>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}

/* A person's tie to an idea or an institution, read from either end. */
function TieRow({ tie, t, phrase, name, onGo }: { tie: Tie; t: number | null; phrase: string; name: string; onGo: () => void }) {
  return (
    <li className={isOn(tie.time, t) ? undefined : "dim"}>
      <details>
        <summary>{phrase && <span>{phrase[0]!.toUpperCase() + phrase.slice(1)}</span>}<b>{name}</b><span className="when">{tie.time.label}</span></summary>
        <Proof claim={tie.claim} />
        <button type="button" className="plain" onClick={onGo}>Go to {name}</button>
      </details>
    </li>
  );
}

function Chips({ items, label }: { items: { id: string; name: string; go: () => void }[]; label?: string }) {
  return items.length > 0 && <p className="chips">{label && <span>{label}</span>}{items.map((i) => <button key={i.id} type="button" onClick={i.go}>{i.name}</button>)}</p>;
}

function TopicPanel({ topic, t, onSelect }: { topic: Topic; t: number | null; onSelect: (s: Selection) => void }) {
  const idea = topic.kind === "idea";
  const groups = idea ? [{ title: "Argued for it", own: topic.ties.filter((x) => !against(x)) }, { title: "Argued against", own: topic.ties.filter(against) }] : [{ title: "People", own: topic.ties }];
  return (
    <article className="topic">
      <header>
        <p className="side">{KIND[topic.kind]}</p>
        <h2>{topic.name}</h2>
        {topic.place && <p>{topic.place.name === topic.name ? topic.place.modern : [topic.place.name, topic.place.modern].filter(Boolean).join(", ")}</p>}
      </header>
      {topic.sections.map((s, i) => (
        <section key={s.title}>
          {i > 0 && <h3>{s.title}</h3>}
          {s.claims.map((c) => <div key={c.id} className={i ? "statement" : "statement lead"}><Proof claim={c} /></div>)}
          {i === 0 && topic.guides.length > 0 && (
            <aside className="guides" aria-label="The scholars this page follows">
              <h3>This page follows</h3>
              <ul>{topic.guides.map((g) => <li key={g.name}><b>{g.name}</b><span>{g.on}</span><cite>{g.source.citation}</cite></li>)}</ul>
            </aside>
          )}
        </section>
      ))}
      {groups.map((g) => g.own.length > 0 && (
        <section key={g.title}>
          <h3>{idea && <i className={g.title === "Argued for it" ? "pro" : "con"} aria-hidden="true" />}{g.title}</h3>
          <ul className="links">{g.own.map((x) => <TieRow key={x.id} tie={x} t={t} phrase={idea && x.code !== "taught_practice" ? "" : x.inverse} name={nameOf(x.person)} onGo={() => onSelect({ type: "person", id: x.person })} />)}</ul>
        </section>
      ))}
      {topic.councils.length > 0 && <section><h3>Councils</h3><Chips items={topic.councils.map((c) => ({ id: c.id, name: c.short, go: () => onSelect({ type: "council", id: c.id }) }))} /></section>}
      {topic.works.length > 0 && <section><h3><Quill />{idea ? "Where he writes about it" : "Writings tied to it"}</h3><Chips items={topic.works.map((w) => ({ id: w.id, name: w.name, go: () => onSelect({ type: "person", id: PALAMAS, work: w.id }) }))} /></section>}
      {topic.place && topic.place.tier !== "A" && <p className="reasoning">Location: {topic.place.basis}</p>}
      <p className="reasoning">Drawn from the sources named above. Still to be reviewed by a specialist.</p>
    </article>
  );
}

/* A link between two people. `title` replaces the other person's name where the panel is already about the two of them. */
function LinkBody({ link, from, title, onSelect, onTime }: { link: Link; from: string; title?: string; onSelect: (s: Selection) => void; onTime?: (t: number) => void }) {
  const out = link.from === from;
  const other = out ? link.to : link.from;
  const phrase = `${out ? link.label : link.inverse}${title ? ` ${nameOf(other)}` : ""}`;
  return (
    <details>
      <summary>
        <span><Stroke kind={link.kind} />{phrase[0]!.toUpperCase() + phrase.slice(1)}</span>
        <b>{title ?? nameOf(other)}</b>
        <span className="when">{link.time.label}</span>
      </summary>
      <Proof claim={link.claim} />
      {onTime && <button type="button" className="plain" onClick={() => onTime(startOf(link))}>Show this time on the map</button>}
      <button type="button" className="plain" onClick={() => onSelect({ type: "person", id: other })}>Go to {nameOf(other)}</button>
    </details>
  );
}

/* Just inside the stretch, so that the change is still fresh on the map. */
const startOf = (l: Link) => Math.max(FIRST_YEAR, l.time.from) + Math.min(0.02, (l.time.to - l.time.from) / 2);

/* In the panel of Palamas: the people who did not stand to him in one way all along. */
function Turns({ t, onTime, onSelect }: { t: number | null; onTime: (t: number) => void; onSelect: (s: Selection) => void }) {
  return (
    <section className="turns">
      <h3>Who changed toward him</h3>
      <ul>
        {turned.map((id) => (
          <li key={id}>
            <button type="button" className="plain" onClick={() => onSelect({ type: "person", id })}>{nameOf(id)}</button>
            <ol>
              {stepsOf(id).map((l) => (
                <li key={l.id} className={t !== null && standing(id, t).link === l ? "now" : undefined}>
                  <button type="button" title="Show this time on the map" onClick={() => onTime(startOf(l))}><Stroke kind={l.kind} /><b>{l.claim.stance!.now}</b><span className="when">{l.time.label}</span></button>
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ul>
    </section>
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

/* The same four parts for every council, so that later ones can be read and compared in the same way. */
function WhatItDid({ acts }: { acts: Acts }) {
  const list = (rows: Titled[]) => rows.map((r) => <div key={r.claim.id} className="statement"><h4>{r.name}</h4><Proof claim={r.claim} /></div>);
  const part = (title: string, count: string, body: ReactNode) => (
    <details className="part">
      <summary>{title} <span>{count}</span></summary>
      {body}
    </details>
  );
  return (
    <section className="acts">
      <h3>What happened</h3>
      {acts.synopsis.map((c) => <div key={c.id} className="statement"><Proof claim={c} /></div>)}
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

function CouncilPanel({ council: c, onSelect }: { council: Council; onSelect: (s: Selection) => void }) {
  const missing = c.signers.filter((s) => !s.at).length;
  return (
    <article>
      <header>
        <p className={`side ${c.side}`}>{c.side === "for" ? "Upheld Palamas" : "Went against Palamas"}</p>
        <h2>{c.name}</h2>
        <p>{c.time.label}, {c.place.name}</p>
      </header>
      <p className="lead">{c.outcome}</p>
      <Chips label="What was argued" items={ideas.filter((i) => i.councils.includes(c)).map((i) => ({ id: i.id, name: i.short, go: () => onSelect({ type: "idea", id: i.id }) }))} />
      <WhatItDid acts={c.acts} />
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

function Intro({ lost, onSelect }: { lost: boolean; onSelect: (s: Selection) => void }) {
  return (
    <article>
      <header><h2>One map</h2></header>
      {lost && <p role="alert"><b>This link names something the map does not hold.</b> It may have been cut short or changed. Everything on the map can still be found by search.</p>}
      <p className="lead">Nine councils between 1341 and 1368 argued over the teaching of Gregory Palamas. This map holds the councils, the people around him and the road he travelled.</p>
      <p>Click a face, a dot or a council. Press play to watch the years pass.</p>
      <Chips label="What they argued about" items={ideas.map((i) => ({ id: i.id, name: i.short, go: () => onSelect({ type: "idea", id: i.id }) }))} />
      <p>Every record names its source and page. All of them are still under review.</p>
      <p>The portraits are modern illustrations. Open a person to read what each one rests on. Letters stand for people who have no portrait yet. Faces fan out around the place they belong to, and a thin line leads back to it.</p>
      <p className="proof">Relief: Terrain Tiles on AWS (Mapzen and its data providers). Coasts and rivers: Natural Earth.</p>
    </article>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><Atlas /></StrictMode>);
