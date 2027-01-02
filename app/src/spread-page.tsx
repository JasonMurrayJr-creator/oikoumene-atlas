import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BaseMap, onScreen, type Padding, type Target, type View } from "./BaseMap";
import { Edges } from "./Edges";
import { ASSESSMENT, Proof } from "./proof";
import { Shading } from "./Shading";
import { councilById, pageOf, withYear } from "./site";
import { SiteBar } from "./SiteBar";
import { Wider } from "./SiteSearch";
import { sources } from "./sources";
import {
  churchById, churches, FIRST, history, LAST, momentOf, moments, proofs, ranks, REACH, RULED, ruleOf, rules, search, shareOf, silent, SILENT,
  stepOf, tiesIn, townById, towns, upTo, type Church, type Level, type Seat, type Stage, type Tie, type Town,
} from "./spread-model";
import { useTheme } from "./use-theme";

/* The patriarchates on the map, and the spread of Christianity from the first community to 787. */

type Shade = "dark" | "light";
type Mode = "church" | "when";
interface Layers { names: boolean; shading: boolean; ties: boolean }

/* One hue from strong to faint: the earlier a town is on record, the stronger it stands out. */
const AGES: { to: number; label: string; dark: string; light: string }[] = [
  { to: 98, label: "By the year 98", dark: "#fff4cf", light: "#45160a" },
  { to: 180, label: "99 to 180", dark: "#f4cf74", light: "#7a3210" },
  { to: 325, label: "181 to 325", dark: "#dba13a", light: "#a8601a" },
  { to: 451, label: "326 to 451", dark: "#b0762a", light: "#c48a3d" },
  { to: 600, label: "452 to 600", dark: "#8a5c31", light: "#d1a769" },
  { to: 787, label: "601 to 787", dark: "#6c5140", light: "#d8bd92" },
];
const ageOf = (t: Town) => AGES.find((a) => t.first <= a.to)!;
const EARLY = { dark: "#e3bd6b", light: "#a8741a" };
const NONE = { dark: "#9aa3ab", light: "#7d7668" };
const LEVELS: Record<Level, string> = { 1: "Few, or not known", 2: "Many, but a minority", 3: "About half, or more" };
const TIERS = { A: "Firmly placed", B: "Placed within its district", C: "Uncertain or disputed" };

const isPhone = () => matchMedia("(max-width: 860px)").matches;
const room = (): Padding => (isPhone() ? { left: 14, right: 14, top: 76, bottom: 190 } : { left: 300, right: 404, top: 20, bottom: 150 });
const around = (t: { lon: number; lat: number }): Target => ({ bounds: [t.lon - 4, t.lat - 2.8, t.lon + 4, t.lat + 2.8] });
const whole = (): Target => ({ bounds: isPhone() ? [4, 26, 47, 46] : [-10.5, 24, 54, 53] });
/* Room to move the East clear of the panel. */
const LIMITS: [number, number, number, number] = [-62, 2, 118, 74];
const within = (y: number) => Math.min(LAST, Math.max(FIRST, Math.round(y)));
/* An address such as #451/antioch opens the map in that year with that church or town. */
function fromAddress() {
  const [year, ...rest] = decodeURIComponent(location.hash.slice(1)).split("/");
  const id = rest.join("/");
  return { year: Number(year) ? within(Number(year)) : 451, id: churchById.has(id) || townById.has(id) ? id : null };
}

export function SpreadPage() {
  const [start] = useState(fromAddress);
  const [year, setYear] = useState(start.year);
  const [picked, setPicked] = useState<string | null>(start.id);
  const [mode, setMode] = useState<Mode>("church");
  const [layers, setLayers] = useState<Layers>({ names: true, shading: true, ties: true });
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState(() => !isPhone() || !!start.id);
  const [drawer, setDrawer] = useState(false);
  const [graph, setGraph] = useState(false);
  const [target, setTarget] = useState<Target>(() => (start.id && townById.has(start.id) ? around(townById.get(start.id)!) : whole()));
  const [padding, setPadding] = useState(room);
  const seen = useRef<View | null>(null);
  const panel = useRef<HTMLElement>(null);
  const shade = useTheme();

  useEffect(() => {
    const measure = () => setPadding(room());
    const follow = () => { const to = fromAddress(); setYear(to.year); setPicked(to.id); };
    addEventListener("resize", measure);
    addEventListener("hashchange", follow);
    return () => { removeEventListener("resize", measure); removeEventListener("hashchange", follow); };
  }, []);
  useEffect(() => {
    if (!playing) history_(year, picked);
  }, [year, picked, playing]);

  /* Two years at a time, with a rest at every turning point. */
  useEffect(() => {
    if (!playing) return;
    if (year >= LAST) { setPlaying(false); return; }
    const next = Math.min(LAST, year + 2, moments.find((m) => m.year > year)?.year ?? LAST);
    const wait = moments.some((m) => m.year === year) ? 2200 : 75;
    const timer = setTimeout(() => setYear(next), wait);
    return () => clearTimeout(timer);
  }, [playing, year]);

  const pick = useCallback((id: string | null) => {
    setPicked(id);
    setDrawer(false);
    if (id) { setOpen(true); setGraph(false); }
    panel.current?.scrollTo(0, 0);
  }, []);
  const goTo = (t: Town) => {
    setPlaying(false);
    if (t.first > year) setYear(t.first);
    pick(t.id);
    setTarget(around(t));
  };
  const jump = (y: number) => { setPlaying(false); setYear(within(y)); panel.current?.scrollTo(0, 0); };

  const church = picked ? churchById.get(picked) : undefined;
  const town = picked ? townById.get(picked) : undefined;
  const moment = momentOf(year);
  const at = moments.findLastIndex((m) => m.year <= year);
  return (
    <div className="atlas council-map spread-map">
      <SiteBar page="patriarchates" />
      <main className={open ? "with-panel" : undefined}>
        <h1 className="visually-hidden">The patriarchates and the spread of Christianity, to the year {LAST}</h1>
        <BaseMap limits={LIMITS} target={target} padding={padding} seen={seen} onBackground={() => picked && pick(null)}>
          {(view) => <Towns view={view} year={year} mode={mode} shade={shade} layers={layers} church={church} town={town} onPick={pick} />}
        </BaseMap>

        <div className="search-dock">
          <Search onPick={goTo} />
          <button type="button" className="layers-button" aria-expanded={drawer} onClick={() => setDrawer(!drawer)}>Key</button>
        </div>

        <section className={`layers${drawer ? " open" : ""}`} aria-label="What the map shows">
          <h2>Colour the cities by</h2>
          <div className="which" role="group" aria-label="Colour the cities by">
            <button type="button" aria-pressed={mode === "church"} onClick={() => setMode("church")}>Patriarchate</button>
            <button type="button" aria-pressed={mode === "when"} onClick={() => setMode("when")}>First record</button>
          </div>
          {mode === "church" ? <Key year={year} shade={shade} picked={picked} onPick={pick} /> : <Ages year={year} shade={shade} />}
          <h2>On the map</h2>
          <ul>
            <Switch id="shading" on={layers.shading} set={(shading) => setLayers({ ...layers, shading })}>Soft shading</Switch>
            <Switch id="ties" on={layers.ties} set={(ties) => setLayers({ ...layers, ties })}>Ties and breaks between sees</Switch>
            <Switch id="names" on={layers.names} set={(names) => setLayers({ ...layers, names })}>Names of cities</Switch>
          </ul>
          {layers.shading && (
            <div className="share-key">
              <h3>How many were Christian</h3>
              {([1, 2, 3] as const).map((l) => <span key={l}><i className={`share-${l}`} />{LEVELS[l]}</span>)}
            </div>
          )}
          {layers.ties && (
            <div className="tie-key">
              {([["leads", "Authority"], ["apart", "A break, or no appeal"], ["disputed", "A disputed claim"]] as const).map(([k, label]) => <span key={k}><svg width="30" height="8" aria-hidden="true"><path className={k} d="M1,4H29" /></svg>{label}</span>)}
            </div>
          )}
          <p className="hint">No source draws these borders. The colour reaches at most {REACH} km from a city on record and stops halfway to a city of another patriarchate. Stripes mark a disputed claim.</p>
          <ul className="shapes">
            <li><svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true"><path d={CIRCLE(5)} /></svg>Firmly placed</li>
            <li><svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true"><path d={SQUARE(4.6)} /></svg>Placed within its district</li>
            <li><svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true"><path className="hollow" d={DIAMOND(5.6)} /></svg>Uncertain place, not shaded</li>
            <li><svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true"><path className="hollow" d={CIRCLE(4.6)} /></svg>No record for {SILENT} years</li>
          </ul>
        </section>

        {graph && (
          <section className="glass roll graph" aria-label="Graph of cities on record">
            <Graph year={year} shade={shade} onYear={jump} onPick={pick} />
          </section>
        )}

        {open ? (
          <aside className="panel" ref={panel} aria-label={town?.name ?? church?.name ?? "This year"}>
            <button type="button" className="close" aria-label={picked ? "Back to this year" : "Close"} onClick={() => (picked ? pick(null) : setOpen(false))}>×</button>
            {town ? <TownCard key={town.id} town={town} year={year} shade={shade} onPick={pick} onYear={jump} onZoom={() => setTarget(around(town))} />
              : church ? <ChurchCard key={church.id} church={church} year={year} shade={shade} onPick={pick} />
              : <YearCard year={year} shade={shade} onPick={pick} />}
          </aside>
        ) : (
          <button type="button" className="glass reopen" onClick={() => setOpen(true)}>About this year</button>
        )}

        <section className="timeline" aria-label="Years">
          <button type="button" className="play" aria-label={playing ? "Pause" : "Play"} onClick={() => { if (!playing && year >= LAST) setYear(FIRST); setPlaying(!playing); }}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d={playing ? "M3 2h4v12H3zM9 2h4v12H9z" : "M4 2l10 6-10 6z"} /></svg>
          </button>
          <p className="now-year"><b>AD {year}</b><span>{upTo(year).length.toLocaleString("en-US")} cities on record{moment && `. ${moment.title}, ${moment.year}`}</span></p>
          <div className="steps-bar">
            <button type="button" disabled={at <= 0 && year <= (moments[0]?.year ?? 0)} onClick={() => jump(moments.findLast((m) => m.year < year)?.year ?? FIRST)}>Earlier</button>
            <button type="button" disabled={at === moments.length - 1} onClick={() => jump(moments.find((m) => m.year > year)?.year ?? LAST)}>Later</button>
            <button type="button" aria-pressed={graph} onClick={() => { setGraph(!graph); if (isPhone()) setOpen(false); }}>{graph ? "Show the map" : "Show as a graph"}</button>
          </div>
          <div className="years">
            <div className="track" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); jump(FIRST + ((e.clientX - r.left) / r.width) * (LAST - FIRST)); }} />
            <input id="year" type="range" aria-label="Year" min={FIRST} max={LAST} value={year} onChange={(e) => { setPlaying(false); setYear(Number(e.target.value)); }} />
            {moments.map((m) => <button key={m.year} type="button" className="mark" style={{ left: place(m.year) }} title={`${m.year}: ${m.title}`} aria-label={`${m.year}: ${m.title}`} aria-current={m.year === year ? "true" : undefined} onClick={() => { jump(m.year); if (picked) pick(null); }} />)}
            <div className="ticks" aria-hidden="true">{[30, 100, 200, 300, 400, 500, 600, 700, 787].map((y, i) => <span key={y} className={i % 2 && y !== 787 ? "few" : undefined} style={y === LAST ? { right: 0, transform: "none" } : { left: place(y) }}>{y}</span>)}</div>
          </div>
        </section>
      </main>
    </div>
  );
}

const place = (y: number) => `${((y - FIRST) / (LAST - FIRST)) * 100}%`;
const history_ = (year: number, id: string | null) => window.history.replaceState(null, "", `#${year}${id ? `/${id}` : ""}`);

function Switch({ id, on, set, children }: { id: string; on: boolean; set: (on: boolean) => void; children: React.ReactNode }) {
  return <li><label><input id={`layer-${id}`} type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} /><span>{children}</span></label></li>;
}

function Key({ year, shade, picked, onPick }: { year: number; shade: Shade; picked: string | null; onPick: (id: string | null) => void }) {
  const here = upTo(year);
  const count = (id: string | null) => here.filter((t) => (ruleOf(t, year)?.who ?? null) === id).length;
  if (year < RULED) return <p className="hint">Nicaea, in {RULED}, is the first council to name the great sees and their rights. Until then every city has one colour.</p>;
  const none = count(null);
  return (
    <ul className="church-list">
      {churches.map((c) => (
        <li key={c.id}><button type="button" className={[c.under && "under", year < c.from && "later"].filter(Boolean).join(" ") || undefined} aria-pressed={picked === c.id} onClick={() => onPick(picked === c.id ? null : c.id)}><i style={{ background: c[shade] }} />{c.short}<span>{year < c.from ? `from ${c.from}` : count(c.id)}</span></button></li>
      ))}
      {none > 0 && <li><button type="button" disabled><i style={{ background: NONE[shade] }} />No patriarch named<span>{none}</span></button></li>}
    </ul>
  );
}

function Ages({ year, shade }: { year: number; shade: Shade }) {
  const here = upTo(year);
  return <ul className="ramp">{AGES.map((a) => <li key={a.to}><i style={{ background: a[shade] }} />{a.label}<span>{here.filter((t) => ageOf(t) === a).length}</span></li>)}</ul>;
}

function Search({ onPick }: { onPick: (t: Town) => void }) {
  const [query, setQuery] = useState("");
  const hits = search(query).slice(0, 9);
  const choose = (t: Town) => { setQuery(""); onPick(t); };
  return (
    <form className="find" role="search" onSubmit={(e) => { e.preventDefault(); if (hits[0]) choose(hits[0]); }} onKeyDown={(e) => e.key === "Escape" && setQuery("")}>
      <input id="search" type="search" aria-label="Search cities, old and modern names" placeholder="City, old or modern name" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
      {query.trim() && (
        <ul>
          {hits.map((t) => <li key={t.id}><button type="button" onClick={() => choose(t)}><b>{t.name}</b><span>{[t.modern, `by ${t.first}`].filter(Boolean).join(", ")}</span></button></li>)}
          {!hits.length && <li className="none">No city matches “{query.trim()}”.</li>}
          <Wider query={query} onOpen={() => setQuery("")} />
        </ul>
      )}
    </form>
  );
}

const CIRCLE = (r: number) => `M${-r},0a${r},${r} 0 1 0 ${r * 2},0a${r},${r} 0 1 0 ${-r * 2},0Z`;
const SQUARE = (r: number) => `M${-r},${-r}H${r}V${r}H${-r}Z`;
const DIAMOND = (r: number) => `M0,${-r}L${r},0L0,${r}L${-r},0Z`;
const STAR = Array.from({ length: 10 }, (_, i) => {
  const [a, r] = [-Math.PI / 2 + (i * Math.PI) / 5, i % 2 ? 4.8 : 11.5];
  return `${i ? "L" : "M"}${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
}).join("") + "Z";
type XY = [number, number];
const bend = ([x0, y0]: XY, [x1, y1]: XY) => `M${x0.toFixed(1)},${y0.toFixed(1)}Q${((x0 + x1) / 2 + (y1 - y0) * 0.14).toFixed(1)},${((y0 + y1) / 2 - Math.abs(x1 - x0) * 0.14).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
const endOf = (e: string | Seat): Seat => (typeof e === "string" ? churchById.get(e)!.seat! : e);

interface TownsProps { view: View; year: number; mode: Mode; shade: Shade; layers: Layers; church?: Church; town?: Town; onPick: (id: string) => void }

function Towns({ view, year, mode, shade, layers, church, town, onPick }: TownsProps) {
  const [tip, setTip] = useState<string | null>(null);
  const step = stepOf(year);
  const all = useMemo(() => upTo(step), [step]);
  const firm = useMemo(() => all.filter((t) => t.tier !== "C"), [all]);
  const colour = (id: string | null | undefined) => (id ? churchById.get(id)![shade] : NONE[shade]);
  const coloursOf = (t: Town): string[] => {
    if (mode === "when") return [ageOf(t)[shade]];
    const rule = ruleOf(t, step);
    return !rule ? [EARLY[shade]] : [colour(rule.who), ...(rule.also ? [colour(rule.also)] : [])];
  };
  /* A chosen church stands out together with the parts that belong to it. */
  const inside = (t: Town) => {
    if (!church || mode === "when") return true;
    const rule = ruleOf(t, step);
    return !!rule && [rule.who, rule.also].some((w) => w && (w === church.id || churchById.get(w)!.under === church.id));
  };
  const look = [mode, shade, step, church?.id].join();

  const zoom = Math.log2(view.k / 512);
  const scale = zoom < 3.1 ? 0.66 : zoom < 4.2 ? 0.82 : zoom < 5.5 ? 1 : 1.25;
  const dots = all.map((t) => {
    const [x, y] = onScreen(view, t);
    return { t, x, y, size: (t.lists.length > 7 ? 5 : t.lists.length > 2 ? 4.3 : 3.7) * scale };
  }).filter((d) => d.x > -12 && d.y > -12 && d.x < view.width + 12 && d.y < view.height + 12);
  const seats = mode === "church" ? churches.filter((c) => c.seat && year >= (c.seat.from ?? c.from)).map((c) => ({ c, xy: onScreen(view, c.seat!) })) : [];
  const taken: [number, number, number, number][] = seats.map(({ c, xy: [x, y] }) => { const w = 18 + c.seat!.name.length * 8.6; return c.seat!.left ? [x - w, y - 13, x + 12, y + 11] : [x - 12, y - 13, x + w, y + 11]; });
  const free = (b: [number, number, number, number]) => !taken.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  const labels = mode === "church" && year >= RULED ? churches.filter((c) => c.label && year >= c.from).flatMap((c) => {
    const [x, y] = onScreen(view, c.label!);
    const half = c.label!.text.length * 6;
    const b: [number, number, number, number] = [x - half, y - 12, x + half, y + 5];
    if (!free(b)) return [];
    taken.push(b);
    return [{ c, x, y }];
  }) : [];
  const least = zoom < 3.6 ? 99 : zoom < 4.4 ? 8 : zoom < 5.2 ? 4 : zoom < 6 ? 2 : 0;
  const names = !layers.names ? [] : [...dots].sort((a, b) => Number(b.t === town) - Number(a.t === town) || b.t.lists.length - a.t.lists.length || a.t.first - b.t.first).flatMap((d) => {
    /* Few towns are on record early on, so all of them get their names. */
    if (d.t !== town && ((d.t.lists.length < least && all.length > 90) || !inside(d.t))) return [];
    const text = d.t.name.replace(/ \(.*\)$/, "");
    const w = text.length * 6.7 + 6;
    for (const side of [1, -1]) {
      const x0 = side > 0 ? d.x + d.size + 4 : d.x - d.size - 4 - w;
      const b: [number, number, number, number] = [x0, d.y - 8, x0 + w, d.y + 8];
      if (!free(b)) continue;
      taken.push(b);
      return [{ ...d, text, side }];
    }
    return [];
  });
  const lines = layers.ties ? tiesIn(year).filter((t) => !church || t.between.includes(church.id)) : [];
  const hovered = tip ? dots.find((d) => d.t.id === tip) : undefined;
  return (
    <>
      {layers.shading && <Shading view={view} all={firm} tint={(t) => (inside(t) ? coloursOf(t) : [])} level={(t) => shareOf(t, step).level} look={look} />}
      <svg width={view.width} height={view.height} role="group" aria-label="Cities with Christians on record. The search finds the same cities.">
        <Edges view={view} />
        <g className="church-names">{labels.map(({ c, x, y }) => <text key={c.id} x={x} y={y}>{c.label!.text}</text>)}</g>
        <g className="towns" onClick={(e) => { const id = (e.target as Element).closest("[data-town]")?.getAttribute("data-town"); if (id) onPick(id); }}>
          {dots.map(({ t, x, y, size }) => {
            const [own, other] = coloursOf(t);
            const open = t.tier === "C" || silent(t, year);
            const shape = t.tier === "A" ? CIRCLE(size) : t.tier === "B" ? SQUARE(size * 0.88) : DIAMOND(size * 1.25);
            return (
              <g key={t.id} data-town={t.id} className={inside(t) ? undefined : "dim"} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} onPointerEnter={(e) => e.pointerType === "mouse" && setTip(t.id)} onPointerLeave={() => setTip(null)}>
                <path d={CIRCLE(8)} style={{ fill: "transparent", stroke: "none" }} />
                <path className={open ? "open" : undefined} d={shape} style={open ? { stroke: own } : { fill: own }} />
                {other && <path className="second" d={CIRCLE(size + 1.6)} style={{ stroke: other }} />}
                {t === town && <path className="second" d={CIRCLE(size + 7)} style={{ stroke: "var(--gold)", strokeWidth: 2.4 }} />}
              </g>
            );
          })}
        </g>
        <g className="church-ties">{lines.map((t) => {
          const [a, b] = t.between.map((e) => onScreen(view, endOf(e))) as [XY, XY];
          return <g key={t.title + t.from} className={t.kind}><path d={bend(a, b)} />{t.between.map((e, i) => typeof e !== "string" && <circle key={e.name} cx={(i ? b : a)[0]} cy={(i ? b : a)[1]} r="5" />)}</g>;
        })}</g>
        <g className="see-names">{names.map(({ t, x, y, size, text, side }) => <text key={t.id} x={x + side * (size + 5)} y={y + 4} textAnchor={side > 0 ? "start" : "end"} className={t === town ? "strong" : undefined}>{text}</text>)}</g>
        <g className="seats">{seats.map(({ c, xy: [x, y] }) => <g key={c.id} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} onClick={() => onPick(c.id)}><path d={STAR} fill={c[shade]} /><text x={c.seat!.left ? -14 : 14} y="5" textAnchor={c.seat!.left ? "end" : "start"}>{c.seat!.name}</text></g>)}</g>
      </svg>
      {hovered && (
        <div className="glass hover-card" style={{ left: Math.min(hovered.x + 16, view.width - 270), top: hovered.y + 16 }}>
          <b>{hovered.t.name}</b>
          {hovered.t.modern && <span>{hovered.t.modern}</span>}
          <span>First on record by {hovered.t.first}</span>
          {year >= RULED && <span>{standing(hovered.t, year)}</span>}
          <span>Christians in the region: {LEVELS[shareOf(hovered.t, year).level].toLowerCase()}</span>
        </div>
      )}
    </>
  );
}

function standing(t: Town, year: number): string {
  const rule = ruleOf(t, year);
  if (!rule) return "";
  if (!rule.who) return "No patriarch named";
  const name = (id: string) => churchById.get(id)!.short;
  return rule.also ? `${name(rule.who)}, claimed by ${name(rule.also)}` : name(rule.who);
}

const Proofs = ({ of, plain }: { of: Parameters<typeof proofs>[0]; plain?: boolean }) => <>{proofs(of).map((c, i) => <div key={i} className="statement"><Proof claim={c} plain={plain} /></div>)}</>;

function Ties({ list }: { list: Tie[] }) {
  return <>{list.map((t) => <details key={t.title + t.from} className="tie"><summary>{t.title}<span>{t.kind === "leads" ? "Authority" : t.kind === "apart" ? "Apart" : "Disputed"}, {t.to === LAST ? `from ${t.from}` : `${t.from} to ${t.to}`}</span></summary><p>{t.text}</p><Proofs of={t.evidence} /></details>)}</>;
}

const Share = ({ of, year }: { of: Stage; year: number }) => <section><h3>Christians in the region in {year}: {LEVELS[of.level].toLowerCase()}</h3><p>{of.text}</p><Proofs of={of.evidence} /></section>;

function YearCard({ year, shade, onPick }: { year: number; shade: Shade; onPick: (id: string) => void }) {
  const m = momentOf(year);
  const rank = ranks.findLast((r) => r.from <= year);
  const list = tiesIn(year);
  return (
    <article>
      {m ? (
        <>
          <header><h2>{m.title}</h2><p>{m.year === year ? `AD ${m.year}` : `AD ${m.year}, the last turning point before ${year}`}</p></header>
          <p className="lead">{m.text}</p>
          <section><Proofs of={m.evidence} /></section>
          {m.council && <p><a href={pageOf(m.council)}>{withYear(councilById.get(m.council)!)}, the council page</a></p>}
        </>
      ) : <header><h2>Before the first record</h2><p>AD {year}</p></header>}
      {rank && (
        <section>
          <h3>The great sees in {year}</h3>
          <ol className={`standing${year < 381 ? " unranked" : ""}`}>{rank.order.map((id) => { const c = churchById.get(id)!; return <li key={id}><button type="button" className="plain church-name" onClick={() => onPick(id)}><i style={{ width: 11, height: 11, borderRadius: "50%", background: c[shade] }} />{c.short}</button></li>; })}</ol>
          <p>{rank.text}</p>
          <Proofs of={rank.evidence} />
        </section>
      )}
      {list.length > 0 && <section><h3>How they stood to one another</h3><Ties list={list} /></section>}
      <section>
        <h3>What this map can and cannot show</h3>
        <p>It shows {towns.length.toLocaleString("en-US")} cities that a source names by {LAST}. “On record by {year}” does not say when the first Christians came, and a city without a record may have had many.</p>
        <p className="gap">Cities before 325 come from Harnack’s lists. Later ones come from the lists of bishops at councils, so the map fills in jumps when such a list survives, as it does for Africa in 256 and 411. Gaul and Spain look thin before the sixth century for the same reason. Some cities whose place is uncertain may be counted twice under two spellings.</p>
        <p className="gap">The strength of the shading shows how many people in a region were Christian. About the year 300 it follows Harnack’s four groups of provinces. Nobody counted believers, so later changes are broad judgements, and each city’s card gives the source.</p>
        <p className="gap">Ireland had no cities then. Its marks, and those of Iona and Lindisfarne, stand for churches and monasteries.</p>
        <p className="gap">The colour of a city follows its province and the year. The sources give rulings on provinces and not on each city.</p>
      </section>
      <p className="proof">Relief: Terrain Tiles on AWS (Mapzen and its data providers). Coasts and rivers: Natural Earth.</p>
    </article>
  );
}

function ChurchCard({ church: c, year, shade, onPick }: { church: Church; year: number; shade: Shade; onPick: (id: string) => void }) {
  const under = churches.filter((x) => x.under === c.id);
  const count = (id: string) => upTo(year).filter((t) => ruleOf(t, year)?.who === id).length;
  const claimed = upTo(year).filter((t) => ruleOf(t, year)?.also === c.id).length;
  const mine = tiesIn(year).filter((t) => t.between.includes(c.id));
  return (
    <article>
      <header><h2 className="church-name"><i style={{ background: c[shade] }} />{c.name}</h2>
        <p>{year < c.from ? `The map colours it from ${c.from}` : `${count(c.id)} cities on record by ${year}${claimed ? `, and ${claimed} more that it claimed` : ""}`}</p></header>
      <p className="lead">{c.about}</p>
      {c.under && <p>Part of the patriarchate of <button type="button" className="plain" onClick={() => onPick(c.under!)}>{churchById.get(c.under)!.short}</button>.</p>}
      {under.length > 0 && year >= RULED && <section><h3>Also in its patriarchate</h3><ul className="in-lists">{under.map((u) => <li key={u.id}><button type="button" className="plain church-name" onClick={() => onPick(u.id)}><i style={{ background: u[shade] }} />{u.name}</button> {count(u.id)} cities</li>)}</ul></section>}
      <section><h3>What this rests on</h3><Proofs of={c.evidence} /></section>
      {mine.length > 0 && <section><h3>How it stood to others in {year}</h3><Ties list={mine} /></section>}
    </article>
  );
}

function TownCard({ town: t, year, shade, onPick, onYear, onZoom }: { town: Town; year: number; shade: Shade; onPick: (id: string) => void; onYear: (y: number) => void; onZoom: () => void }) {
  const rule = ruleOf(t, year);
  const source = t.early && sources.get(t.early.source)!;
  const pleiades = /^pleiades:(\d+)$/.exec(t.id)?.[1];
  const changes = rules[t.zone]!;
  const beside = towns.filter((o) => o !== t && Math.abs(o.lat - t.lat) < 0.02 && Math.abs(o.lon - t.lon) < 0.02 && o.first <= Math.max(year, t.first));
  return (
    <>
      <div className="ways"><button type="button" onClick={onZoom}>Zoom here</button></div>
      <article>
        <header><h2>{t.name}</h2><p>{t.modern}</p></header>
        {year < t.first ? <p className="lead">No source used here names this city by {year}. It is first on record by {t.first}. <button type="button" className="plain" onClick={() => onYear(t.first)}>Go to {t.first}</button></p> : (
          <p className="lead">First on record by {t.first}.{silent(t, year) && ` No list used here names it in the ${SILENT} years before ${year}, which does not mean that its Christians were gone.`}</p>
        )}
        {rule && (
          <section className="rule-now" style={{ "--ring": rule.who ? churchById.get(rule.who)![shade] : NONE[shade] } as React.CSSProperties}>
            <h3><span>In {year}: {rule.who ? <button type="button" className="plain" onClick={() => onPick(rule.who!)}>{standing(t, year)}</button> : standing(t, year)}</span></h3>
            <p>{rule.text}</p>
            <div><Proofs of={rule.evidence} />{rule.disputed && <p className="proof"><em>{ASSESSMENT.disputed}</em></p>}</div>
          </section>
        )}
        {year >= t.first && <Share of={shareOf(t, year)} year={year} />}
        {changes.length > 1 && (
          <section><h3>Changes on this map</h3><ul className="in-lists">{changes.map((r) => <li key={r.from}><button type="button" className="plain" onClick={() => onYear(r.from)}>{r.from}</button> {r.who ? [r.who, r.also].filter(Boolean).map((id) => churchById.get(id!)!.short).join(", claimed by ") : "No patriarch named"}{r.rival && ", with two rival lines of bishops"}</li>)}</ul></section>
        )}
        <section>
          <h3>How we know it</h3>
          {t.early && <div className="statement">{t.early.note && <p>{t.early.note}</p>}{t.early.doubt && <p>{t.early.doubt}</p>}<p className="proof">{t.early.doubt && <em>{ASSESSMENT.uncertain}</em>}{source!.short}, {t.early.locator}. On record by {t.early.by}.</p></div>}
          {t.lists.length > 0 && <div className="statement"><p>It stands in {t.lists.length === 1 ? "one list" : `${t.lists.length} entries in the lists`} of bishops:</p><ul className="in-lists">{t.lists.map(([c, r]) => <li key={r}><a href={`${pageOf(c)}#${r}`}>{withYear(councilById.get(c)!)}</a></li>)}</ul></div>}
        </section>
        <section>
          <h3>Where it is</h3>
          {beside.length > 0 && <p>{t.tier === "C" ? "Its place is not known, so it shares a mark with" : "At the same spot:"} {beside.map((o, i) => <span key={o.id}>{i > 0 && ", "}<button type="button" className="plain" onClick={() => onPick(o.id)}>{o.name}</button></span>)}.</p>}
          <p>{TIERS[t.tier]}. {t.province && `Province in the latest list: ${t.province}.`}</p>
          <p className="proof gap">{pleiades ? <a href={`https://pleiades.stoa.org/places/${pleiades}`}>Pleiades {pleiades}</a> : t.hand ? "Placed by hand at the modern town or site. Not checked against a gazetteer." : "No entry in Pleiades was used."}</p>
        </section>
      </article>
    </>
  );
}

/* One row for each church, all on the same scale, so that the rows can be compared. */
function Graph({ year, shade, onYear, onPick }: { year: number; shade: Shade; onYear: (y: number) => void; onPick: (id: string) => void }) {
  const [over, setOver] = useState<number | null>(null);
  const now = over ?? year;
  const most = Math.max(...history.flatMap((l) => l.points.map((p) => p[1])));
  const SPAN = LAST - FIRST;
  const countAt = (points: [number, number][]) => points.findLast((p) => p[0] <= now)?.[1] ?? 0;
  const yearOf = (e: React.PointerEvent | React.MouseEvent) => { const r = e.currentTarget.getBoundingClientRect(); return within(FIRST + ((e.clientX - r.left) / r.width) * SPAN); };
  return (
    <>
      <h2>Cities on record, by patriarchate</h2>
      <p>The numbers only grow when a new list of bishops survives, so a jump shows the evidence and not a wave of conversions. A city that two sees claimed counts for the one it was taken from. The thin lines are the turning points.</p>
      <div className="rows" onPointerLeave={() => setOver(null)}>
        {history.map((l) => {
          const c = l.id ? churchById.get(l.id)! : null;
          const top = Math.max(...l.points.map((p) => p[1]));
          const height = Math.max(20, (top / most) * 92);
          const h = (n: number) => height - (n / most) * 92;
          const path = l.points.map(([y, n], i) => `${i ? `H${y - FIRST}V` : `M0,${height}H${y - FIRST}V`}${h(n).toFixed(1)}`).join("") + `H${SPAN}`;
          const ink = c ? c[shade] : NONE[shade];
          return (
            <div key={l.id ?? "none"} className="row">
              {c ? <button type="button" onClick={() => onPick(c.id)}><i style={{ background: ink }} />{c.short}</button> : <button type="button" disabled><i style={{ background: ink }} />No patriarch named</button>}
              <svg viewBox={`0 0 ${SPAN} ${height}`} height={height} preserveAspectRatio="none" role="img" aria-label={`${c?.name ?? "No patriarch named"}: ${countAt(l.points)} cities on record by ${now}`} onPointerMove={(e) => setOver(yearOf(e))} onClick={(e) => onYear(yearOf(e))}>
                <rect width={SPAN} height={height} fill="transparent" />
                {moments.map((m) => <line key={m.year} className="moment-line" x1={m.year - FIRST} x2={m.year - FIRST} y1="0" y2={height} />)}
                <path d={`${path}V${height}Z`} fill={ink} opacity="0.3" />
                <path className="line" d={path} stroke={ink} />
                <line className="year-line" x1={now - FIRST} x2={now - FIRST} y1="-2" y2={height} />
              </svg>
              <output>{countAt(l.points)}</output>
            </div>
          );
        })}
        <div className="row"><span>In {now}</span><div className="axis" aria-hidden="true">{[100, 200, 300, 400, 500, 600, 700].map((y) => <span key={y} style={{ left: place(y) }}>{y}</span>)}</div><output>{upTo(now).length}</output></div>
      </div>
    </>
  );
}
