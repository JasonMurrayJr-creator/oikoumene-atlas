import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import roman from "../data/geography/roman-325.json";
import type { Acts } from "./acts";
import { BaseMap, onScreen, type Padding, type Target, type View } from "./BaseMap";
import { WORLD } from "./ground";
import { field, fits, isPlaced, type Bounds, type Coloring, type CouncilModel, type CouncilRecord, type Group, type PlacedRecord } from "./council-model";
import { Edges } from "./Edges";
import { CouncilStrip } from "./CouncilStrip";
import { HowReceived, Proof, WhatItDid } from "./proof";
import type { Claim } from "./schema";
import { churchOf, councilById, councils, LIVE_SITE, pageOf, withYear } from "./site";
import { SiteBar } from "./SiteBar";
import { Wider } from "./SiteSearch";
import { useTheme } from "./use-theme";

/* The page of one council, in the look of the unified map: the painted ground, glass cards on it,
   the council or one record in the panel, and the line of all councils below. */

/* What a council did, with its sources. A page can cover more than one council. */
export interface Story { name: string; outcome?: string; presided?: string; date?: Claim; acts: Acts }
interface Props { council: CouncilModel; stories: Story[] }
interface Layers { names: boolean; rings: boolean; lines: boolean; roads: boolean; frontier: boolean }

const around = (r: PlacedRecord): Target => ({ bounds: [r.location.lon - 3.2, r.location.lat - 2.2, r.location.lon + 3.2, r.location.lat + 2.2] });
/* A council that fills the map needs room at the sides, so that it can sit clear of the cards. */
const WAY_OUT: Bounds = [-100, -45, 120, 80];
const isPhone = () => matchMedia("(max-width: 860px)").matches;
const room = (): Padding => (isPhone() ? { left: 24, right: 24, top: 76, bottom: innerHeight * 0.46 } : { left: 316, right: 412, top: 36, bottom: 190 });
const TIERS = { A: "Firmly placed", B: "Placed within its district", C: "Uncertain or disputed" };

export function CouncilPage({ council, stories }: Props) {
  const { config, records, byId } = council;
  const fromAddress = () => byId.get(location.hash.slice(1))?.id ?? null;
  const [selected, setSelected] = useState<string | null>(fromAddress);
  const [open, setOpen] = useState(true);
  const [nearby, setNearby] = useState<string[]>([]);
  const [coloringId, setColoring] = useState(config.colorings[0]!.id);
  const [filterId, setFilter] = useState("");
  const [region, setRegion] = useState("");
  const [layers, setLayers] = useState<Layers>({ names: true, rings: true, lines: true, roads: false, frontier: false });
  const [asList, setAsList] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [viewId, setViewId] = useState(selected ? "" : config.views[0]!.id);
  const [target, setTarget] = useState<Target>(() => {
    const r = selected && byId.get(selected);
    return r && isPlaced(r) ? around(r) : { bounds: config.views[0]!.bounds };
  });
  const [padding, setPadding] = useState(room);
  /* A statement or an unplaced name that the address leads to. */
  const [found, setFound] = useState(() => (fromAddress() ? "" : location.hash.slice(1)));
  const seen = useRef<View | null>(null);
  const panel = useRef<HTMLElement>(null);
  const shade = useTheme();

  const coloring = config.colorings.find((c) => c.id === coloringId)!;
  const visible = useMemo(() => {
    const filter = config.filters.find((f) => f.id === filterId);
    return records.filter((r) => (!region || field(r, config.regions.field) === region) && (!filter || fits(r, filter.when)));
  }, [config, records, region, filterId]);

  useEffect(() => {
    const measure = () => setPadding(room());
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, []);

  const select = useCallback((id: string | null, near: string[] = []) => {
    setSelected(id);
    setNearby(near.length > 1 ? near : []);
    setOpen(true);
    setDrawer(false);
    history.replaceState(null, "", id ? `#${id}` : location.pathname + location.search);
    panel.current?.scrollTo(0, 0);
  }, []);
  const goTo = useCallback((r: CouncilRecord) => {
    setFilter("");
    setRegion("");
    setAsList(false);
    setViewId("");
    select(r.id);
    if (isPlaced(r)) setTarget(around(r));
  }, [select]);

  useEffect(() => {
    const follow = () => {
      const id = fromAddress();
      if (id) goTo(byId.get(id)!);
      else if (location.hash.length > 1) { setSelected(null); setOpen(true); setAsList(false); setDrawer(false); setFound(location.hash.slice(1)); }
    };
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goTo]);

  const record = selected ? byId.get(selected)! : null;
  const colour = (g: { dark: string; light: string }) => g[shade];
  return (
    <div className="atlas council-map">
      <SiteBar page="councils" />
      <main className={open ? "with-panel" : undefined}>
        <h1 className="visually-hidden">{config.title}, {config.when}</h1>
        <BaseMap world={config.world} limits={WAY_OUT} target={target} padding={padding} seen={seen} onBackground={() => { if (selected) select(null); }}>
          {(view) => <Sees view={view} council={council} rows={visible} selected={record} layers={layers} colorOf={(r) => colour(council.groupOf(r, coloring))} colour={colour} onSelect={select} />}
        </BaseMap>

        <div className="search-dock">
          <Search council={council} onPick={goTo} />
          <button type="button" className="layers-button" aria-expanded={drawer} onClick={() => setDrawer(!drawer)}>Filters</button>
        </div>

        <section className={`layers${drawer ? " open" : ""}`} aria-label="What the map shows">
          <h2>Who to show</h2>
          <div className="pick" role="group" aria-label="Who to show">
            {[{ id: "", label: "Everyone on the lists", rows: records }, ...config.filters.map((f) => ({ ...f, rows: records.filter((r) => fits(r, f.when)) }))].map((f) => (
              <button key={f.id} type="button" aria-pressed={filterId === f.id} onClick={() => setFilter(f.id)}>{f.label} <span>{f.rows.length}</span></button>
            ))}
          </div>
          <label className="field">{config.regions.label}
            <select id="region" value={region} onChange={(e) => setRegion(e.target.value)}>
              <option value="">All</option>
              {council.regions.map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
          <h2>Colours</h2>
          <label className="field">What they show
            <select id="coloring" value={coloringId} onChange={(e) => setColoring(e.target.value)}>
              {config.colorings.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
          <Legend council={council} coloring={coloring} colour={colour} />
          <h2>On the map</h2>
          <ul>
            <Switch id="names" on={layers.names} set={(names) => setLayers({ ...layers, names })}>Names of sees</Switch>
            <Switch id="lines" on={layers.lines} set={(lines) => setLayers({ ...layers, lines })}>Lines to the council</Switch>
            {config.rings.length > 0 && <Switch id="rings" on={layers.rings} set={(rings) => setLayers({ ...layers, rings })}>Rings
              <span className="ring-key">{config.rings.map((r) => <span key={r.label}><i style={{ border: `2px ${r.dashed ? "dashed" : "solid"} ${colour(r)}` }} />{r.label}</span>)}</span>
            </Switch>}
            {config.sketch && <Switch id="roads" on={layers.roads} set={(roads) => setLayers({ ...layers, roads })}>Main Roman roads</Switch>}
            {config.sketch && <Switch id="frontier" on={layers.frontier} set={(frontier) => setLayers({ ...layers, frontier })}>Roman frontier</Switch>}
          </ul>
          <p className="hint">Lines join each see to the meeting place and are not routes.{config.sketch && " Roads and frontier are sketched by hand."}</p>
          <ul className="shapes">
            <li><svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true"><circle r="5" /></svg>Firmly placed</li>
            <li><svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true"><path d={SQUARE(4.6)} /></svg>Placed within its district</li>
            <li><svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true"><path className="hollow" d={DIAMOND(5.6)} /></svg>Uncertain or disputed</li>
          </ul>
        </section>

        {asList && (
          <section className="glass roll" aria-label="List of records">
            <RecordList council={council} rows={visible} selected={selected} onPick={(id) => select(id)} />
          </section>
        )}

        {open ? (
          <aside className="panel" ref={panel} aria-label={record ? "Selected record" : "The council"}>
            <button type="button" className="close" aria-label={record ? "Back to the council" : "Close"} onClick={() => (record ? select(null) : setOpen(false))}>×</button>
            {record ? (
              <Record key={record.id} council={council} record={record} nearby={nearby} coloring={coloring} colour={colour} onPick={(id) => select(id, nearby)} onZoom={(r) => { setAsList(false); setViewId(""); setTarget(around(r)); }} onBack={() => select(null)} />
            ) : (
              <About council={council} stories={stories} found={found} />
            )}
          </aside>
        ) : (
          <button type="button" className="glass reopen" onClick={() => setOpen(true)}>About the council</button>
        )}

        <section className="timeline council-bar" aria-label="Views and other councils">
          <div className="views" role="group" aria-label="Part of the map">
            {config.views.map((v) => <button key={v.id} type="button" aria-pressed={viewId === v.id && !asList} onClick={() => { setAsList(false); setViewId(v.id); setTarget({ bounds: v.bounds as Bounds }); }}>{v.label}</button>)}
          </div>
          <p className="count" aria-live="polite">{visible.length === records.length ? `${records.length} ${records.length === 1 ? "record" : "records"}` : `${visible.length} of ${records.length} records`}</p>
          <button type="button" aria-pressed={asList} onClick={() => { setAsList(!asList); if (isPhone()) setOpen(false); }}>{asList ? "Show the map" : "Show as a list"}</button>
          <CouncilStrip current={config.id} />
        </section>
      </main>
    </div>
  );
}

function Switch({ id, on, set, children }: { id: string; on: boolean; set: (on: boolean) => void; children: React.ReactNode }) {
  return <li><label><input id={`layer-${id}`} type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} /><span>{children}</span></label></li>;
}

function Legend({ council, coloring, colour }: { council: CouncilModel; coloring: Coloring; colour: (g: Group) => string }) {
  return (
    <ul className="legend">
      {coloring.groups.map((g) => (
        <li key={g.label}><i style={{ background: colour(g) }} />{g.label}<span>{council.records.filter((r) => council.groupOf(r, coloring) === g).length}</span></li>
      ))}
    </ul>
  );
}

function Search({ council, onPick }: { council: CouncilModel; onPick: (r: CouncilRecord) => void }) {
  const [query, setQuery] = useState("");
  const hits = council.search(query).slice(0, 9);
  const pick = (r: CouncilRecord) => { setQuery(""); onPick(r); };
  return (
    <form className="find" role="search" onSubmit={(e) => { e.preventDefault(); if (hits[0]) pick(hits[0]); }} onKeyDown={(e) => e.key === "Escape" && setQuery("")}>
      <input id="search" type="search" aria-label="Search bishops, sees and modern places" placeholder="Bishop, see, modern place" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
      {query.trim() && (
        <ul>
          {hits.map((r) => <li key={r.id}><button type="button" onClick={() => pick(r)}><b>{r.see.name}</b><span>{[r.person.name, r.location.modern_locality].filter(Boolean).join(", ")}</span></button></li>)}
          {!hits.length && <li className="none">No record of this council matches “{query.trim()}”.</li>}
          <Wider query={query} onOpen={() => setQuery("")} />
        </ul>
      )}
    </form>
  );
}

const SQUARE = (r: number) => `M${-r},${-r}H${r}V${r}H${-r}Z`;
const DIAMOND = (r: number) => `M0,${-r}L${r},0L0,${r}L${-r},0Z`;
const STAR = Array.from({ length: 10 }, (_, i) => {
  const [a, r] = [-Math.PI / 2 + (i * Math.PI) / 5, i % 2 ? 4.6 : 11];
  return `${i ? "L" : "M"}${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
}).join("") + "Z";

type XY = [number, number];
const bend = ([x0, y0]: XY, [x1, y1]: XY) => `M${x0},${y0}Q${(x0 + x1) / 2 + (y1 - y0) * 0.12},${(y0 + y1) / 2 - Math.abs(x1 - x0) * 0.12} ${x1},${y1}`;

interface SeesProps {
  view: View; council: CouncilModel; rows: CouncilRecord[]; selected: CouncilRecord | null; layers: Layers;
  colorOf: (r: CouncilRecord) => string; colour: (g: { dark: string; light: string }) => string; onSelect: (id: string, nearby: string[]) => void;
}

function Sees({ view, council, rows, selected, layers, colorOf, colour, onSelect }: SeesProps) {
  const { config, host, weight, labelOf } = council;
  const [tip, setTip] = useState<string | null>(null);
  const put = (lon: number, lat: number) => onScreen(view, { lon, lat });
  const centre = put(council.centre.lon, council.centre.lat);
  /* A record that is open stays on the map even when the filter leaves it out. */
  const shown = selected && !rows.includes(selected) ? [...rows, selected] : rows;
  const dots = shown.filter(isPlaced).map((r) => {
    const [x, y] = put(r.location.lon, r.location.lat);
    const w = weight(r);
    return { r, x, y, w, size: (w >= 88 ? 6.2 : w >= 55 ? 5 : w > 5 ? 4.2 : 3.5) * (view.k < 512 * 2 ** 3.4 ? 0.7 : 1) };
  }).sort((a, b) => Number(a.r === selected) - Number(b.r === selected) || a.w - b.w);
  const inside = dots.filter((d) => d.x > -20 && d.y > -20 && d.x < view.width + 20 && d.y < view.height + 20);

  /* Names, the weightiest first, where there is room. Closer in, more of them. */
  const zoom = Math.log2(view.k / 512);
  const least = zoom < 3.4 ? 80 : zoom < 5.1 ? 55 : zoom < 6 ? 25 : 0;
  /* A council that met where no bishop on the map had his see still gets its star and the name of the place. */
  const seat = config.seat && { ...config.seat, x: centre[0], y: centre[1] };
  const taken: [number, number, number, number][] = seat ? [[seat.x - 12, seat.y - 12, seat.x + 20 + seat.name.length * 7.4, seat.y + 12]] : [];
  const named = new Set<string>();
  const names = !layers.names ? [] : [...inside].reverse().sort((a, b) => Number(b.r === selected) - Number(a.r === selected) || b.w - a.w).flatMap((d) => {
    if (d.r !== selected && d.w < least) return [];
    const text = labelOf(d.r);
    /* Two bishops of one town need its name once. */
    const spot = `${text} ${Math.round(d.x)} ${Math.round(d.y)}`;
    if (named.has(spot)) return [];
    const w = text.length * 6.8 + 6;
    for (const side of [1, -1]) {
      const x0 = side > 0 ? d.x + d.size + 5 : d.x - d.size - 5 - w;
      const b: [number, number, number, number] = [x0, d.y - 8, x0 + w, d.y + 8];
      if (taken.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
      taken.push(b);
      named.add(spot);
      return [{ ...d, text, side }];
    }
    return [];
  });
  /* The names of seas and regions give way to the sees. */
  const regions = config.mapNames.flatMap((n) => {
    const [x, y] = put(...n.at);
    const half = n.text.length * (n.sea ? 4.3 : 5.1) + 4;
    const clear = !taken.some((o) => x - half < o[2] && x + half > o[0] && y - 14 < o[3] && y + 5 > o[1]) && inside.filter((d) => Math.abs(d.x - x) < half && Math.abs(d.y - y + 4) < 11).length < 2;
    return clear ? [{ n, x, y }] : [];
  });
  const near = (d: { x: number; y: number }) => inside.filter((o) => Math.hypot(o.x - d.x, o.y - d.y) <= 14).sort((a, b) => Math.hypot(a.x - d.x, a.y - d.y) - Math.hypot(b.x - d.x, b.y - d.y)).map((o) => o.r.id);
  const path = (line: number[][]) => line.map(([lon, lat], i) => `${i ? "L" : "M"}${put(lon!, lat!).map((n) => n.toFixed(1)).join()}`).join("");
  const hovered = tip ? inside.find((d) => d.r.id === tip) : undefined;
  return (
    <>
      <svg width={view.width} height={view.height} role="group" aria-label="The sees on the map. The list shows the same records.">
        <defs><radialGradient id="glow"><stop offset="0" stopColor="var(--gold)" stopOpacity="0.6" /><stop offset="1" stopColor="var(--gold)" stopOpacity="0" /></radialGradient></defs>
        <Edges view={view} tiles={config.world ? WORLD : undefined} />
        <g className="map-names">{regions.map(({ n, x, y }) => <text key={n.text} x={x} y={y} className={n.sea ? "sea" : undefined}>{n.text}</text>)}</g>
        {layers.frontier && <g className="frontier">{roman.frontier.map((l, i) => <path key={i} d={path(l)} />)}</g>}
        {layers.roads && <g className="roads">{roman.roads.map((l, i) => <path key={i} d={path(l)} />)}</g>}
        {layers.lines && <g className={`spokes${selected ? " quiet" : ""}`}>{dots.map((d) => <path key={d.r.id} d={bend([d.x, d.y], centre)} stroke={colorOf(d.r)} pathLength={1} />)}</g>}
        {selected && isPlaced(selected) && selected !== host && <path className="own-spoke" d={bend(put(selected.location.lon, selected.location.lat), centre)} />}
        {selected && isPlaced(selected) && selected.location.alternatives?.map((a) => {
          const [from, to] = [put(selected.location.lon, selected.location.lat), put(a.lon, a.lat)];
          return <g key={a.name} className="other-place"><path d={`M${from}L${to}`} /><path transform={`translate(${to})`} d={DIAMOND(6)} /></g>;
        })}
        <circle cx={centre[0]} cy={centre[1]} r="34" fill="url(#glow)" />
        <g className="sees">
          {inside.map(({ r, x, y, size }) => {
            const own = colorOf(r);
            const ring = layers.rings ? config.rings.filter((o) => fits(r, o.when)) : [];
            const open = r.location.tier === "C";
            return (
              <g key={r.id} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} data-see={r.id} onClick={() => onSelect(r.id, near({ x, y }))} onPointerEnter={(e) => e.pointerType === "mouse" && setTip(r.id)} onPointerLeave={() => setTip(null)}>
                <circle r="11" fill="transparent" />
                {r === selected && <circle className="chosen" r={size + 8} />}
                {ring.map((o, i) => <circle key={o.label} r={size + 3.4 + i * 2.6} fill="none" stroke={colour(o)} strokeWidth="1.5" strokeDasharray={o.dashed ? "2.6 2" : undefined} />)}
                {r === host ? <path className="host" d={STAR} /> : <path d={r.location.tier === "A" ? `M${-size},0a${size},${size} 0 1 0 ${size * 2},0a${size},${size} 0 1 0 ${-size * 2},0Z` : r.location.tier === "B" ? SQUARE(size * 0.88) : DIAMOND(size * 1.25)} fill={open ? "var(--halo)" : own} stroke={open ? own : "var(--halo)"} strokeWidth={open ? 2 : 1} />}
                {config.crossed && fits(r, config.crossed) && <path className="cross" stroke={open ? own : "var(--halo)"} d={`M${-size * 0.5},${-size * 0.5}L${size * 0.5},${size * 0.5}M${size * 0.5},${-size * 0.5}L${-size * 0.5},${size * 0.5}`} />}
              </g>
            );
          })}
        </g>
        {seat && <g className="see-names"><path className="host" d={STAR} transform={`translate(${seat.x.toFixed(1)} ${seat.y.toFixed(1)})`} /><text x={seat.x + 15} y={seat.y + 4} className="strong">{seat.name}</text></g>}
        <g className="see-names">{names.map(({ r, x, y, size, text, side }) => <text key={r.id} x={x + side * (size + 6)} y={y + 4} textAnchor={side > 0 ? "start" : "end"} className={r === host || r === selected ? "strong" : undefined}>{text}</text>)}</g>
      </svg>
      {hovered && (
        <div className="glass hover-card" style={{ left: Math.min(hovered.x + 16, view.width - 270), top: hovered.y + 16 }}>
          <b>{hovered.r.see.name}</b>
          <span>{hovered.r.person.name}, {hovered.r.rank.toLowerCase()}</span>
          <span>{hovered.r.see.province}</span>
        </div>
      )}
    </>
  );
}

function About({ council: { config, unplaced }, stories, found }: { council: CouncilModel; stories: Story[]; found: string }) {
  const entry = councilById.get(config.id)!;
  const at = councils.indexOf(entry);
  const [before, after] = [councils[at - 1], councils[at + 1]];
  const presided = config.presided ?? stories[0]?.presided;
  const received = stories.some((s) => s.acts.reception);
  const toReception = () => document.getElementById("reception")?.scrollIntoView();
  /* An address can end in #reception, in one statement such as #act-chalcedon-451-4, or in one name that cannot be placed. The page opens there. */
  useEffect(() => {
    const at = found && document.getElementById(found);
    if (!at) return;
    for (let up: HTMLElement | null = at; up; up = up.parentElement) if (up instanceof HTMLDetailsElement) up.open = true;
    at.scrollIntoView({ block: found === "reception" ? "start" : "center" });
    at.classList.add("found");
    return () => at.classList.remove("found");
  }, [found]);
  return (
    <article>
      <header>
        <h2>{config.title}</h2>
        <p>{config.when}, {config.where}</p>
      </header>
      <p className="lead">{config.lead ?? stories[0]?.outcome}</p>
      <Received id={config.id} />
      {received && <p><button type="button" className="plain" onClick={toReception}>How it was received, as each side told it</button></p>}
      {stories.map((s, i) => (
        <div key={s.name} className="story">
          {stories.length > 1 && <h3 className="assembly">{s.name}</h3>}
          {i > 0 && <p className="gap">{s.outcome}</p>}
          <WhatItDid acts={s.acts} open={i === 0} />
          {s.acts.reception && <HowReceived reception={s.acts.reception} />}
          {s.date && <section><h3>When it met</h3><Proof claim={{ ...s.date, evidence: s.date.evidence.slice(-1) }} /></section>}
        </div>
      ))}
      {!stories.length && <p className="proof">This page shows who took part. What the council decided is not written up here yet.</p>}
      {presided && <section><h3>Who presided</h3><p>{presided}</p></section>}
      <section>
        <h3>The {entry.placed} entries on the map</h3>
        <p>{config.represented}</p>
        {config.list && <p className="gap">{config.list}</p>}
        {unplaced.length > 0 && (
          <details className="part unplaced">
            <summary>Names that cannot be placed <span>{unplaced.length}</span></summary>
            <ul>{unplaced.map((u, i) => <li key={i} id={`unplaced-${i}`}><b>{u.name}</b>{u.see_as_written && u.see_as_written !== "—" && `, ${u.see_as_written}`}{u.list_no && ` (${u.list_no})`}<span>{u.note}</span></li>)}</ul>
          </details>
        )}
        {config.differs && (
          <details className="part unplaced">
            <summary>{config.differs.title} <span>{config.differs.items.length}</span></summary>
            <ul>{config.differs.items.map((d) => <li key={d.name}><b>{d.name}</b><span>{d.text}</span></li>)}</ul>
          </details>
        )}
        <p className="proof gap">{config.basis}</p>
        {config.party?.method && <p className="proof gap">{config.party.method}</p>}
        <p className="gap"><a href={`${LIVE_SITE}data/${entry.data}`}>Get the data behind this map (GeoJSON)</a></p>
      </section>
      <section>
        <h3>Where to go next</h3>
        <ul className="onward">
          {config.links.map((l) => <li key={l.href}><a href={l.href}>{l.text}</a></li>)}
          {before && <li>Before it: <a href={pageOf(before.id)}>{withYear(before)}</a></li>}
          {after && <li>After it: <a href={pageOf(after.id)}>{withYear(after)}</a></li>}
        </ul>
      </section>
      <p className="proof">Relief: Terrain Tiles on AWS (Mapzen and its data providers). Coasts and rivers: Natural Earth.</p>
    </article>
  );
}

function Received({ id }: { id: string }) {
  const c = councilById.get(id)!;
  return <p className="received"><span>{c.receivedLabel}</span>{c.received.map((r) => <b key={r}>{churchOf(r)}</b>)}{c.note && <span className="but">{c.note[0]!.toUpperCase() + c.note.slice(1)}.</span>}</p>;
}

function RecordList({ council, rows, selected, onPick }: { council: CouncilModel; rows: CouncilRecord[]; selected: string | null; onPick: (id: string) => void }) {
  return (
    <table>
      <thead><tr><th>See</th><th>Bishop</th><th>Rank</th><th>Province</th><th>Place</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} aria-selected={r.id === selected}>
            <td><button type="button" className="plain" onClick={() => onPick(r.id)}>{council.labelOf(r)}</button></td>
            <td>{r.person.name}</td><td>{r.rank}</td><td>{r.see.province}</td><td>{TIERS[r.location.tier]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface RecordProps {
  council: CouncilModel; record: CouncilRecord; nearby: string[]; coloring: Coloring; colour: (g: Group) => string;
  onPick: (id: string) => void; onZoom: (r: PlacedRecord) => void; onBack: () => void;
}

function Record({ council, record: r, nearby, coloring, colour, onPick, onZoom, onBack }: RecordProps) {
  const { config, byId, labelOf, groupOf } = council;
  const at = r.location;
  const person = config.people[r.id];
  const party = config.party && (config.party.names[r.stance?.party ?? ""] ?? "Not assigned");
  const [copied, setCopied] = useState(false);
  return (
    <>
      <div className="ways">
        <button type="button" className="back" onClick={onBack}><svg width="9" height="12" viewBox="0 0 9 12" aria-hidden="true"><path d="M7 1L2 6l5 5" /></svg>The council</button>
        {isPlaced(r) && <button type="button" onClick={() => onZoom(r)}>Zoom here</button>}
        <button type="button" onClick={() => navigator.clipboard.writeText(location.href).then(() => setCopied(true), () => setCopied(false))}>{copied ? "Copied" : "Copy link"}</button>
      </div>
      <article className="see-record">
        {nearby.length > 1 && (
          <div className="chips">
            <span>{nearby.length} records close together here</span>
            {nearby.map((id) => <button key={id} type="button" aria-pressed={id === r.id} onClick={() => onPick(id)}>{labelOf(byId.get(id)!)}</button>)}
          </div>
        )}
        <header>
          <h2>{r.see.name}</h2>
          <p>{[at.modern_locality, at.modern_country].filter(Boolean).join(", ")}</p>
        </header>
        <section className="stance" style={{ "--ring": colour(groupOf(r, coloring)) } as React.CSSProperties}>
          <b>{r.person.name}</b>
          {r.person.name_original && <span lang={/\p{Script=Greek}/u.test(r.person.name_original) ? "el" : /\p{Script=Syriac}/u.test(r.person.name_original) ? "syr" : "la"}>{r.person.name_original}</span>}
          <span>{r.rank}. {String(field(r, config.standing))}.</span>
          {config.badges.filter((b) => fits(r, b.when)).map((b) => <span key={b.text}>{b.text}.</span>)}
          {person && <a href={person.href}>{person.text}</a>}
        </section>
        {config.party && (
          <section className="party">
            <h3>{config.party.label}</h3>
            <p>{party}.</p>
            <p className="proof">{r.stance?.party ? `${r.stance.certainty}. ${basisOf(r)}` : "The sources used for this map do not say where this person stood."}</p>
          </section>
        )}
        <OtherLists record={r.id} />
        {r.notes && <p className="lead">{r.notes}</p>}
        {r.dispute.note && <section className="contested"><h3>Contested or dual claim</h3><p>{r.dispute.note}</p></section>}
        <dl>
          <dt>Record</dt><dd>{[r.id, ...config.numbers.flatMap(([label, path]) => (field(r, path) ? [`${label} ${field(r, path)}`] : []))].join(", ")}</dd>
          {config.facts.map(([label, path]) => field(r, path) != null && <Fact key={label} label={label} value={String(field(r, path))} />)}
          <Fact label="Location" value={at.tier_label.replace(" - ", ", ")} />
          <Fact label="Coordinates" value={isPlaced(r) ? `${r.location.lat.toFixed(4)}°N, ${Math.abs(r.location.lon).toFixed(4)}°${r.location.lon >= 0 ? "E" : "W"}` : "None given"} />
          <dt>Pleiades</dt><dd>{at.pleiades_id ? <a href={`https://pleiades.stoa.org/places/${at.pleiades_id}`}>{at.pleiades_id}</a> : "No entry used"}</dd>
          <Fact label="Barrington Atlas" value={at.barrington_ref ?? "No entry used"} />
          <Fact label="In the lists" value={r.see.variants ?? "No variant recorded"} />
        </dl>
        {!!at.alternatives?.length && <section><h3>Other places proposed</h3>{at.alternatives.map((a) => <p key={a.name}><b>{a.name}.</b> {a.note}</p>)}</section>}
        <section><h3>Sources</h3><p className="proof">{r.sources.text}.{r.sources.references && ` ${r.sources.references.join("; ")}.`}</p></section>
      </article>
    </>
  );
}

/* The other councils where the same man is listed, and those where he may be. The file is made by scripts/make_search_data.mjs. */
interface InList { record: string; council: string; name: string | null; see: string }
interface Same { with: InList[]; steps: { record: string; stated: boolean; why: string }[]; perhaps: (InList & { why: string })[] }
const sameMan = () => import("../data/site/same-man.json").then((m) => m.default as unknown as Record<string, Same>);

function OtherLists({ record }: { record: string }) {
  const [same, setSame] = useState<Same>();
  useEffect(() => {
    let here = true;
    void sameMan().then((all) => { if (here) setSame(all[record]); });
    return () => { here = false; };
  }, [record]);
  if (!same) return null;
  const link = (o: InList) => <a href={`${pageOf(o.council)}#${o.record}`}>{withYear(councilById.get(o.council)!)}</a>;
  const sure = same.steps.every((s) => s.stated);
  return (
    <section className="other-lists">
      {same.with.length > 0 && <>
        <h3>{sure ? "The same man at other councils" : "Probably the same man at other councils"}</h3>
        <ul>{same.with.map((o) => <li key={o.record}>{link(o)}, as {o.name} of {o.see}</li>)}</ul>
        {[...new Set(same.steps.map((s) => s.why))].map((why) => <p key={why} className="proof">{why}</p>)}
      </>}
      {same.perhaps.length > 0 && <>
        <h3>Perhaps the same man</h3>
        <ul>{same.perhaps.map((o) => <li key={o.record}>{link(o)}, as {o.name} of {o.see}<p className="proof">{o.why}</p></li>)}</ul>
      </>}
    </section>
  );
}

/* The records begin the reason with the certainty, which the page has already said. */
const basisOf = (r: CouncilRecord) => (r.stance?.basis ?? "").replace(/^(Documented|Group-level|Probable): (.)/, (_, __, first: string) => first.toUpperCase());

const Fact = ({ label, value }: { label: string; value: string }) => <><dt>{label}</dt><dd>{value}</dd></>;
