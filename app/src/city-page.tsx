import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { frame } from "./camera";
import { Edges } from "./Edges";
import { onScreen, RELIEF, relief, WIDE, wide, type View } from "./ground";
import { Painting } from "./Painting";
import { councilById, councils, pageOf, withYear } from "./site";
import { SiteBar } from "./SiteBar";
import { placeLabels } from "./city-labels";
import { useTheme } from "./use-theme";

/* One city through time: every council list that names its bishop, where he went, and the years with no record. */
type Part = "took" | "sent" | "opposed" | "absent";
export interface CityEntry { council: string; record: string; person: string; at: string; part: Part; text: string; source: string; same?: string; maybe?: string; none?: boolean; link?: { text: string; href: string } }
export interface City {
  id: string; name: string; lon: number; lat: number; modern: string; lead: string;
  /* The place on the map where the city stands, and how many men and councils the entries come to. */
  home: string | null; homeLabel?: string; men: number; atLeast: boolean; councils: number;
  places: Record<string, { name: string; lon: number; lat: number }>;
  entries: CityEntry[];
  gaps: { after: number; before: number; text: string }[];
  missing?: { quote: string; who: string; source: string; after: string };
  links: { text: string; href: string }[];
}

const PARTS: Record<Part, string> = { took: "Took part", sent: "Represented by others", opposed: "There, and against the council", absent: "Named, but not there" };
const yearOf = (e: CityEntry) => councilById.get(e.council)!.year;
const phone = () => matchMedia("(max-width: 860px)").matches;
const show = (record: string) => document.getElementById(record)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
const Mark = ({ part }: { part: Part }) => <svg className={`mark ${part}`} width="16" height="16" viewBox="-8 -8 16 16" aria-hidden="true">{part === "absent" ? <path d="M0,-6.5L6.5,0L0,6.5L-6.5,0Z" /> : <circle r={part === "sent" ? 5 : 5.5} />}</svg>;

export function CityPage({ city }: { city: City }) {
  const [lit, setLit] = useState<string | null>(null);
  const first = yearOf(city.entries[0]!);
  const last = yearOf(city.entries.at(-1)!);
  const pick = (record: string) => { setLit(record); show(record); };
  return (
    <div className="city">
      <SiteBar page="cities" />
      <main>
        <section className="city-top" aria-labelledby="city-name">
          <CityMap city={city} lit={lit} onPick={pick} />
          <div className="glass city-card">
            <h1 id="city-name" className={city.name.split(" ").some((w) => w.length > 12 && !w.includes("-")) ? "long" : undefined}>{city.name}</h1>
            <p className="soft">{city.modern}</p>
            <p>{city.lead} The atlas finds {city.atLeast && "at least "}{city.men} of its bishops in the records of {city.councils} councils, from {first} to {last}.</p>
            <ul className="key">{(Object.keys(PARTS) as Part[]).filter((p) => city.entries.some((e) => e.part === p)).map((p) => <li key={p}><Mark part={p} />{PARTS[p]}<span>{city.entries.filter((e) => e.part === p).length}</span></li>)}</ul>
          </div>
          <Years city={city} lit={lit} onPick={pick} />
        </section>

        <div className="city-body">
          <section aria-labelledby="bishops">
            <h2 id="bishops">The bishops of {city.name}, council by council</h2>
            <ol className="bishops">
              {city.entries.map((e, i) => {
                const gap = city.gaps.find((g) => i > 0 && g.after === yearOf(city.entries[i - 1]!) && g.before === yearOf(e));
                return [
                  gap && <li key={gap.after} className="gap-years"><b>{gap.before - gap.after} years without a record</b><p>{gap.text}</p></li>,
                  <li key={e.record} id={e.record} className={lit === e.record ? "lit" : undefined} onPointerEnter={(ev) => ev.pointerType === "mouse" && setLit(e.record)} onFocus={() => setLit(e.record)}>
                    <span className="year">{yearOf(e)}</span>
                    <div>
                      <h3>{e.person}</h3>
                      <p className="how"><Mark part={e.part} />{PARTS[e.part]} · <a href={`${pageOf(e.council)}#${e.record}`}>{withYear(councilById.get(e.council)!)}</a></p>
                      <p>{e.text}</p>
                      {e.link && <p><a href={e.link.href}>{e.link.text}</a></p>}
                      <details><summary>Source</summary><p>{e.source}</p></details>
                    </div>
                  </li>,
                ];
              })}
            </ol>
          </section>

          <aside>
            <section>
              <h2>What the gaps mean</h2>
              <p>A gap here is a gap in the lists that survive, or in the councils the atlas has added so far. It does not mean that {city.name} had no bishop.</p>
              {city.missing && <><blockquote><p>“{city.missing.quote}”</p><footer>{city.missing.who}. <span>{city.missing.source}</span></footer></blockquote><p>{city.missing.after}</p></>}
            </section>
            <section>
              <h2>Where to go next</h2>
              <ul className="onward">{city.links.map((l) => <li key={l.href}><a href={l.href}>{l.text}</a></li>)}</ul>
            </section>
            <p><a href="./cities.html">All the cities</a></p>
            <p className="soft">This page is drawn from the council lists of the atlas. No specialist has reviewed it.{!city.missing && " The opening lines are general background and are not taken from the lists."} <a href="./method.html">How the lists were made</a></p>
          </aside>
        </div>
      </main>
    </div>
  );
}

/* The painted ground, with a line from the city to each place its bishops went. */
function CityMap({ city, lit, onPick }: { city: City; lit: string | null; onPick: (record: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View | null>(null);
  const shade = useTheme();
  /* The city itself is always on the map, also when no council met there. */
  const places = useMemo(() => {
    const met = Object.entries(city.places).map(([id, p]) => ({ id, name: p.name.split(",")[0]!, lon: p.lon, lat: p.lat, home: id === city.home, entries: city.entries.filter((e) => e.at === id) }));
    const own = met.find((p) => p.home);
    if (own) Object.assign(own, { name: city.homeLabel ?? city.name, lon: city.lon, lat: city.lat });
    return [own ?? { id: "home", name: city.name, lon: city.lon, lat: city.lat, home: true, entries: [] }, ...met.filter((p) => !p.home).sort((a, b) => b.entries.length - a.entries.length)];
  }, [city]);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => {
      const { width, height } = e!.contentRect;
      const pad = phone() ? { left: 34, right: 84, top: 44, bottom: 40 } : { left: Math.min(470, width * 0.38), right: 150, top: 60, bottom: 130 };
      setView(frame(places.map((p) => [p.lon, p.lat]), width, height, pad, 5.4));
    });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, [places]);
  const now = city.entries.find((e) => e.record === lit)?.at;
  const home = view && onScreen(view, city);
  const labels = useMemo(() => {
    if (!view) return [];
    /* On a wide screen the card and the line of years lie over the ground. */
    const clear = phone() ? { x0: 4, y0: 4, x1: view.width - 4, y1: view.height - 4 } : { x0: Math.min(440, view.width * 0.37), y0: 6, x1: view.width - 8, y1: view.height - 112 };
    return placeLabels(places.map((p) => {
      const [x, y] = onScreen(view, p);
      return { x, y, words: `${p.name}${p.entries.length ? ` ${p.entries.length}` : ""}`, size: p.home ? (phone() ? 18 : 21) : phone() ? 13 : 15, dot: p.home ? 8 : 5.5 };
    }), clear);
  }, [view, places]);
  return (
    <div className="ground plate" ref={box}>
      {view && home && (
        <>
          <Painting view={view} tiles={WIDE} src={wide[shade]} />
          <Painting view={view} tiles={RELIEF} src={relief[shade]} />
          <svg width={view.width} height={view.height} role="group" aria-label={`Where the bishops of ${city.name} went`}>
            <defs><radialGradient id="glow"><stop offset="0" stopColor="var(--gold)" stopOpacity="0.6" /><stop offset="1" stopColor="var(--gold)" stopOpacity="0" /></radialGradient></defs>
            <Edges view={view} />
            {places.filter((p) => !p.home).map((p) => {
              const [x, y] = onScreen(view, p);
              const went = p.entries.some((e) => e.part === "took" || e.part === "opposed");
              const bend = `M${home[0]},${home[1]}Q${(x + home[0]) / 2 + (home[1] - y) * 0.16},${(y + home[1]) / 2 - Math.abs(home[0] - x) * 0.16} ${x},${y}`;
              return <path key={p.id} className={`way${went ? "" : " letter"}${now === p.id ? " lit" : ""}`} d={bend} strokeWidth={1.4 + p.entries.length * 0.3} />;
            })}
            <circle cx={home[0]} cy={home[1]} r="44" fill="url(#glow)" />
            {places.map((p, i) => {
              const [x, y] = onScreen(view, p);
              const n = p.entries.length;
              const first = p.entries[0]?.record;
              const press = first ? { role: "button", tabIndex: 0, "aria-label": `${p.name}: ${n} ${n === 1 ? "entry" : "entries"}`, onClick: () => onPick(first), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(first); } } } : {};
              const label = labels[i];
              return (
                <g key={p.id} className={`spot${p.home ? " home" : ""}${now === p.id ? " lit" : ""}`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} {...press}>
                  <circle r="18" fill="transparent" /><circle className="dot" r={p.home ? 8 : 5.5} />
                  {label && <text x={label.x} y={label.y} textAnchor={label.anchor}>{p.name}{n > 0 && <> <tspan>{n}</tspan></>}</text>}
                </g>
              );
            })}
          </svg>
        </>
      )}
    </div>
  );
}

const FROM = 240;
const TO = 1890;
const share = (year: number) => `${((year - FROM) / (TO - FROM)) * 100}%`;

/* Every council of the atlas as a small tick, and the ones that name the city's bishop above them. */
function Years({ city, lit, onPick }: { city: City; lit: string | null; onPick: (record: string) => void }) {
  return (
    <nav className="glass city-years" aria-label={`Councils that name a bishop of ${city.name}`}>
      <div className="line">
        {councils.map((c) => <i key={c.id} style={{ left: share(c.year) }} />)}
        {city.entries.map((e) => <button key={e.record} type="button" className={`${e.part}${lit === e.record ? " lit" : ""}`} style={{ left: share(yearOf(e)) }} title={`${e.person}, ${yearOf(e)}`} aria-label={`${e.person}, ${withYear(councilById.get(e.council)!)}`} onClick={() => onPick(e.record)} />)}
        {[300, 600, 900, 1200, 1500, 1800].map((y) => <span key={y} style={{ left: share(y) }}>{y}</span>)}
      </div>
      <p className="soft">Small ticks are all {councils.length} councils in the atlas. The marks are the ones that name a bishop of {city.name}.</p>
    </nav>
  );
}
