import { StrictMode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./fonts";
import "./look.css";
import "./home.css";
import points from "../data/site/points.json";
import { between, ease, frame, progress } from "./camera";
import { CouncilStrip } from "./CouncilStrip";
import { Edges } from "./Edges";
import { extent, mercator, onScreen, relief, RELIEF, still, theme, wide, WIDE, world, WORLD, type View } from "./ground";
import { Journey } from "./Journey";
import { Painting } from "./Painting";
import athanasius from "./portraits/athanasius.webp";
import maximus from "./portraits/maximus.webp";
import palamas from "./portraits/gregory-palamas.webp";
import smallDark from "./relief/small-dark.webp";
import smallLight from "./relief/small-light.webp";
import smallWorldDark from "./relief/small-world-dark.webp";
import smallWorldLight from "./relief/small-world-light.webp";
import { churchOf, collections, councilById, councils, LIVE_SITE, pageOf, tally, tiers, type CouncilEntry, nameOf, withYear } from "./site";
import { SiteBar } from "./SiteBar";

const seesOf = (id: string) => (points as unknown as Record<string, [number, number][]>)[id]!;
/* A council whose bishops came from beyond the wide painting is shown on the whole world. */
const EDGE = extent(WIDE);
const groundOf = (c: CouncilEntry) => (seesOf(c.id).every((at) => { const [x, y] = mercator(...at); return x > EDGE.x0 && x < EDGE.x1 && y > EDGE.y0 && y < EDGE.y1; }) ? WIDE : WORLD);
const total = councils.reduce((n, c) => n + c.count, 0);
const undrawn = councils.reduce((n, c) => n + c.count - c.placed, 0);
const unplaced = councils.reduce((n, c) => n + c.unplaced, 0);
const REPO = "https://github.com/JasonMurrayJr-creator/oikoumene-atlas";
const CITE = "Murray, Jason. Oikoumene: A Historical Atlas of the Christian World. Independent digital humanities research project, 2026.";

const lives = [
  { id: "athanasius", name: "St. Athanasius", from: 325, to: 373, href: "./atlas.html#map--athanasius" },
  { id: "maximus", name: "St. Maximus", from: 580, to: 662, href: "./atlas.html#map--maximus" },
  { id: "palamas", name: "St. Gregory Palamas", from: 1295, to: 1368, href: "./atlas.html#map" },
];

function useShade() {
  const [now, set] = useState<"dark" | "light">(theme);
  useEffect(() => {
    const change = () => set(theme());
    addEventListener("themechange", change);
    return () => removeEventListener("themechange", change);
  }, []);
  return now;
}

function Home() {
  const shade = useShade();
  return (
    <div className="home">
      <SiteBar page="home" />
      <main>
        <Journey shade={shade} />
        <Hero shade={shade} />
        <Lives />
        <Councils shade={shade} />
        <Certainty />
        <Next />
        <Data />
      </main>
      <footer>
        <p>Jason Murray, University of Notre Dame, 2026</p>
        <p><a href="https://github.com/JasonMurrayJr-creator/oikoumene-atlas">Source on GitHub</a></p>
        <p><a href="./method.html">Method and sources</a></p>
        <p><a href={`${LIVE_SITE}archive/first-site/`}>The first version of this site</a></p>
        <p>Relief: Terrain Tiles on AWS (Mapzen and its data providers). Coasts and rivers: Natural Earth.</p>
      </footer>
    </div>
  );
}

/* The painted world with one council on it at a time. The line below goes through all of them. */
function Hero({ shade }: { shade: "dark" | "light" }) {
  const [current, setCurrent] = useState(councilById.get("nicaea-325")!);
  const [playing, setPlaying] = useState(false);
  const pick = (c: CouncilEntry) => { setPlaying(false); setCurrent(c); };
  useEffect(() => {
    if (!playing) return;
    const wait = setTimeout(() => {
      const next = councils[councils.indexOf(current) + 1];
      if (next) setCurrent(next);
      if (!next || next === councils.at(-1)) setPlaying(false);
    }, 3400);
    return () => clearTimeout(wait);
  }, [playing, current]);
  const play = () => {
    if (!playing && current === councils.at(-1)) setCurrent(councils[0]!);
    setPlaying(!playing);
  };
  return (
    <section className="hero" id="journey" aria-labelledby="hero-title">
      <Ground council={current} shade={shade} />
      <div className="opening">
        <h2 id="hero-title">Go through the councils yourself</h2>
        <p>The map holds the names on the lists of sixty-three councils and synods between 256 and 1870, each with the sources for the name and the city. Press play, or pick a council on the line.</p>
        <p className="doors"><a className="door quiet" href="#maps">Find a council</a></p>
      </div>
      <article className="glass now-showing" aria-live={playing ? "off" : "polite"}>
        <p className="year">{current.year}</p>
        <h3>{nameOf(current)}</h3>
        <p className="soft">{current.where}</p>
        <p>{tally(current)}</p>
        <p><a href={pageOf(current.id)}>Open this council</a></p>
      </article>
      <div className="glass time">
        <button type="button" className="play" aria-label={playing ? "Pause" : "Play through the councils"} onClick={play}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d={playing ? "M3 2h4v12H3zM9 2h4v12H9z" : "M4 1.5v13l10-6.5z"} /></svg>
        </button>
        <CouncilStrip current={current.id} onPick={pick} lives={lives} />
      </div>
    </section>
  );
}

/* All the sees of a council, clear of the words. */
const aim = (c: CouncilEntry, width: number, height: number) =>
  frame([...seesOf(c.id), c.host], width, height, width > 860 ? { left: Math.min(560, width * 0.4), right: 70, top: 50, bottom: 210 } : { left: 24, right: 24, top: 30, bottom: 30 }, 6.3, groundOf(c));

function Ground({ council, shade }: { council: CouncilEntry; shade: "dark" | "light" }) {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View | null>(null);
  const seen = useRef<View | null>(null);
  seen.current = view;
  const size = useRef<string>("");

  const go = useCallback((c: CouncilEntry, jump: boolean) => {
    const { clientWidth, clientHeight } = box.current!;
    const to = aim(c, clientWidth, clientHeight);
    const from = seen.current;
    if (jump || !from || still()) { setView(to); return () => {}; }
    const start = performance.now();
    let next = requestAnimationFrame(function step(now) {
      const t = progress(now - start, 0, 1100);
      setView(between(from, to, ease(t), t < 1 && from.k < 512 * 2 ** 2.4 ? WORLD : groundOf(c)));
      if (t < 1) next = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(next);
  }, []);

  useLayoutEffect(() => go(council, false), [council, go]);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => {
      const next = `${e!.contentRect.width}x${e!.contentRect.height}`;
      if (size.current && size.current !== next) go(council, true);
      size.current = next;
    });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, [council, go]);

  const far = view && view.k < 512 * 2 ** 2.4;
  const all = far || groundOf(council) === WORLD;
  const marks = useMemo(() => seesOf(council.id).map(([lon, lat]) => ({ lon, lat })), [council]);
  return (
    <div className="ground plate" ref={box} role="img" aria-label={`Map of the sees of the ${withYear(council)}`}>
      {view && (
        <>
          {all && [-1, 0, 1].map((turn) => <Painting key={turn} view={{ ...view, left: view.left + turn * view.k }} tiles={WORLD} src={world[shade]} />)}
          {!far && <Painting view={view} tiles={WIDE} src={wide[shade]} />}
          {!far && <Painting view={view} tiles={RELIEF} src={relief[shade]} />}
          <svg width={view.width} height={view.height} aria-hidden="true"><Edges view={view} tiles={all ? WORLD : WIDE} /></svg>
          <Lit key={council.id} view={view} marks={marks} host={council.host} name={council.where.split(/[,·]/)[0]!.trim()} />
        </>
      )}
    </div>
  );
}

function Lit({ view, marks, host, name }: { view: View; marks: { lon: number; lat: number }[]; host: [number, number]; name: string }) {
  const [hx, hy] = onScreen(view, { lon: host[0], lat: host[1] });
  const at = marks.map((m) => onScreen(view, m));
  const n = (v: number) => v.toFixed(1);
  const spokes = at.map(([x, y]) => `M${n(x)},${n(y)}Q${n((x + hx) / 2 + (hy - y) * 0.12)},${n((y + hy) / 2 - Math.abs(hx - x) * 0.12)} ${n(hx)},${n(hy)}`).join("");
  const dots = at.map(([x, y]) => `M${n(x)},${n(y)}h0`).join("");
  return (
    <svg className="lit" width={view.width} height={view.height} aria-hidden="true">
      <defs><radialGradient id="glow"><stop offset="0" stopColor="var(--gold)" stopOpacity="0.6" /><stop offset="1" stopColor="var(--gold)" stopOpacity="0" /></radialGradient></defs>
      <path className="lit-spokes" d={spokes} />
      <path className="lit-rim" d={dots} /><path className="lit-dots" d={dots} />
      <circle cx={hx} cy={hy} r="46" fill="url(#glow)" />
      <circle className="lit-host" cx={hx} cy={hy} r="7" />
      <text x={hx} y={hy - 16} textAnchor="middle">{name}</text>
    </svg>
  );
}

function Lives() {
  return (
    <section className="band" id="saints" aria-labelledby="saints-title">
      <h2 id="saints-title">Three saints on one map</h2>
      <p className="under">Each has a road to follow, the people for and against them, their dated writings and the councils that touched them. Every statement on the map names its source.</p>
      <div className="lives">
        <a href={lives[0]!.href}>
          <img src={athanasius} width="760" height="886" alt="St. Athanasius of Alexandria, a new picture that follows a later icon" loading="lazy" />
          <div><h3>St. Athanasius of Alexandria</h3><p className="soft">Bishop from 328 to 373</p><p>He was at Nicaea as a deacon. As bishop he was sent away five times, and the map follows him to Gaul, to Rome and into hiding in Egypt.</p></div>
        </a>
        <a href={lives[1]!.href}>
          <img src={maximus} width="760" height="890" alt="St. Maximus the Confessor, a new picture that follows a later icon" loading="lazy" />
          <div><h3>St. Maximus the Confessor</h3><p className="soft">About 580 to 662</p><p>A monk who fled the wars of the seventh century to Africa and Rome. He was exiled three times for teaching that Christ has a human will as well as a divine one.</p></div>
        </a>
        <a href={lives[2]!.href}>
          <img src={palamas} width="760" height="890" alt="St. Gregory Palamas, a new picture in the style of an icon" loading="lazy" />
          <div><h3>St. Gregory Palamas</h3><p className="soft">1295 or 1296 to 1357, the year disputed</p><p>He left the imperial court for Mount Athos and later defended its monks and their way of prayer. Nine councils between 1341 and 1368 argued over his teaching.</p></div>
        </a>
      </div>
      <p className="fine">The portraits are modern illustrations.</p>
    </section>
  );
}

function Councils({ shade }: { shade: "dark" | "light" }) {
  const small = shade === "light" ? [smallLight, smallWorldLight] as const : [smallDark, smallWorldDark] as const;
  return (
    <section className="band deep" id="maps" aria-labelledby="maps-title">
      <h2 id="maps-title">Fifty-eight councils and synods</h2>
      <p className="under">They are grouped by the churches whose history they belong to. Each opens on a map of its own, where you can look up any bishop and city.</p>
      <p className="jump">{collections.map((c) => <a key={c.id} href={`#${c.id}`}>{c.title}</a>)}</p>
      {collections.map((c) => (
        <section key={c.id} id={c.id} className="collection" aria-labelledby={`${c.id}-title`}>
          <header><h3 id={`${c.id}-title`}>{c.title}</h3><p>{c.text}</p></header>
          {c.groups.map((g) => (
            <div key={g.title ?? c.id}>
              {g.title && c.groups.length > 1 && <h4>{g.title}</h4>}
              <ul className="cards">{g.councils.map((id) => <Card key={id} council={councilById.get(id)!} small={small} />)}</ul>
            </div>
          ))}
          {c.note && <p className="fine">{c.note}</p>}
        </section>
      ))}
    </section>
  );
}

const UNIT = 10000;

function Card({ council: c, small }: { council: CouncilEntry; small: readonly [string, string] }) {
  const { box, dots, host, ALL } = useMemo(() => {
    const ALL = extent(groundOf(c));
    const at = seesOf(c.id).map(([lon, lat]) => mercator(lon, lat).map((v) => v * UNIT) as [number, number]);
    const host = mercator(...c.host).map((v) => v * UNIT) as [number, number];
    const [xs, ys] = [[...at, host].map((p) => p[0]), [...at, host].map((p) => p[1])];
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const w = Math.min(Math.max((x1 - x0) * 1.25, (y1 - y0) * 1.3 * (16 / 9), 420), (ALL.x1 - ALL.x0) * UNIT);
    const h = (w * 9) / 16;
    const hold = (v: number, low: number, high: number) => Math.min(high * UNIT, Math.max(low * UNIT, v));
    const box = [hold((x0 + x1 - w) / 2, ALL.x0, ALL.x1 - w / UNIT), hold((y0 + y1 - h) / 2, ALL.y0, ALL.y1 - h / UNIT), w, h];
    return { ALL, box, host, dots: at.map(([x, y]) => `M${x.toFixed(1)},${y.toFixed(1)}h0`).join("") };
  }, [c]);
  return (
    <li className="card">
      <a href={pageOf(c.id)}>
        <svg viewBox={box.map((v) => v.toFixed(1)).join(" ")} aria-hidden="true">
          <image href={small[groundOf(c) === WORLD ? 1 : 0]} x={ALL.x0 * UNIT} y={ALL.y0 * UNIT} width={(ALL.x1 - ALL.x0) * UNIT} height={(ALL.y1 - ALL.y0) * UNIT} preserveAspectRatio="none" />
          <path className="card-dots" d={dots} /><circle className="card-host" cx={host[0]} cy={host[1]} r={box[2]! / 52} />
        </svg>
        <b className="year">{c.year}</b>
        <span className="name">{nameOf(c)}</span>
      </a>
      <p className="soft">{c.where} · {tally(c)}</p>
      <p className="about">{c.text}</p>
      <p className="church">{c.receivedLabel} {c.received.map(churchOf).join(", ")}{c.note && ` (${c.note})`}. <a href={`${LIVE_SITE}data/${c.data}`}>Data</a></p>
    </li>
  );
}

function Certainty() {
  const rows = [
    { tier: tiers.A, mark: <circle r="8" />, title: "Firmly placed", text: "A known site, securely identified with its ancient see." },
    { tier: tiers.B, mark: <path d="M-7,-7H7V7H-7Z" />, title: "Placed within its district", text: "The region or district is known, but not the exact site." },
    { tier: tiers.C, mark: <path className="hollow" d="M0,-9L9,0L0,9L-9,0Z" />, title: "Uncertain or disputed", text: "Approximate, contested, or resting on a disputed identification." },
  ];
  return (
    <section className="band" id="read" aria-labelledby="read-title">
      <h2 id="read-title">How sure each place is</h2>
      <p className="under">Ancient sees do not always fall neatly on modern ground. The shape of each mark on a council’s map says how firm its place is.</p>
      <ul className="tiers">
        {rows.map((r) => (
          <li key={r.title}>
            <svg width="26" height="26" viewBox="-13 -13 26 26" aria-hidden="true">{r.mark}</svg>
            <h3>{r.title}</h3>
            <p className="figure">{r.tier.toLocaleString("en")}</p>
            <div className="share"><i style={{ width: `${(r.tier / total) * 100}%` }} /></div>
            <p>{r.text}</p>
          </li>
        ))}
      </ul>
      <p className="fine">These add up to {total.toLocaleString("en")} entries from {councils.length} lists{undrawn > 0 && `, ${undrawn} of them kept off the map until its see is settled`}. An entry is one name in one list, so this is not a count of different bishops or cities: a bishop who came to two councils is counted at each, and a few names stand twice in the same list. Another {unplaced} names could not be placed. They are in the downloads and on the council pages.</p>
    </section>
  );
}

function Next() {
  const strands = [
    ["Lives and careers", "The lives, careers and relationships of Christianity’s historical figures."],
    ["Church geography", "How patriarchates, dioceses, jurisdictions and their boundaries developed."],
    ["Monasteries", "Monasteries, religious orders and the elders and disciples who link them."],
    ["The spread of Christianity", "Missions, conversions and the growth of Christian communities."],
    ["Theology", "Controversies and traditions, and the people who carried them."],
    ["Manuscripts", "The texts and documents through which Christian traditions came down to us."],
    ["The map through time", "Changing borders and institutions, seen century by century."],
  ];
  return (
    <section className="band deep" id="beyond" aria-labelledby="beyond-title">
      <h2 id="beyond-title">What will be added</h2>
      <p className="under">The councils came first and the three saints followed. The plan is to join people, places, institutions, events and sources in one connected history.</p>
      <dl className="strands">{strands.map(([name, text]) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl>
    </section>
  );
}

function Data() {
  const [copied, setCopied] = useState(false);
  return (
    <section className="band" id="data" aria-labelledby="data-title">
      <h2 id="data-title">Use and cite the data</h2>
      <p className="under">Every council’s list can be downloaded as GeoJSON from its entry above. The files hold the same corrections as the maps, and each corrected entry says what was changed and why. The <a href={`${REPO}/tree/main/data`}>data folder</a> explains the fields and keeps the lists as they were before correction. Each point gives the bishop, the province, the sources, how sure the place is, and its Pleiades and Barrington Atlas references where they exist. <a href="./method.html">Method and sources</a> explains how the atlas is made, and lists the works cited and every correction.</p>
      <div className="cite-box" id="cite">
        <p>Murray, Jason. <cite>Oikoumene: A Historical Atlas of the Christian World</cite>. Independent digital humanities research project, 2026. <a href={LIVE_SITE}>{LIVE_SITE}</a></p>
        <button type="button" onClick={() => navigator.clipboard.writeText(`${CITE} ${LIVE_SITE}`).then(() => setCopied(true), () => setCopied(false))}>{copied ? "Copied" : "Copy citation"}</button>
      </div>
    </section>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><Home /></StrictMode>);
