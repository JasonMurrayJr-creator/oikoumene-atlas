import { useEffect, useRef, useState } from "react";
import { Nave, OnTrial, TwoCouncils } from "./ActsDiagram";
import { TONES, toneOf, type ActsModel, type Drawn, type Quote, type Session, type Step } from "./acts-model";
import { BaseMap, onScreen, type Padding, type Target, type View } from "./BaseMap";
import type { Bounds, CouncilConfig } from "./council-model";
import { Edges } from "./Edges";
import { SiteBar } from "./SiteBar";
import { useTheme } from "./use-theme";

/* The acts of one council, step by step: the map and the diagram follow the moment that is open in the panel. */

const WAY_OUT: Bounds = [-100, -45, 120, 80];
const MOMENT_MS = 8500;
const isPhone = () => matchMedia("(max-width: 860px)").matches;
const room = (): Padding => (isPhone() ? { left: 24, right: 24, top: 76, bottom: innerHeight * 0.5 } : { left: 380, right: 430, top: 40, bottom: 130 });
const pages = (s: string) => `${/[–,-]/.test(s) ? "pp." : "p."} ${s}`;

export function ActsPage({ acts, config }: { acts: ActsModel; config: CouncilConfig }) {
  const { sessions, guide } = acts;
  const steps = sessions.flatMap((s, i) => s.beats.map((_, j): Step => [i, j]));
  const fromAddress = () => {
    const [id, n] = location.hash.slice(1).split("-");
    const at = steps.findIndex(([i, j]) => sessions[i]!.id === id && j === Number(n) - 1);
    return Math.max(0, at);
  };
  const [at, setAt] = useState(fromAddress);
  const [playing, setPlaying] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [notes, setNotes] = useState(false);
  const [padding, setPadding] = useState(room);
  const seen = useRef<View | null>(null);
  const panel = useRef<HTMLElement>(null);
  const strip = useRef<HTMLOListElement>(null);
  const shade = useTheme();
  const step = steps[at]!;
  const session = sessions[step[0]]!;
  const moment = session.beats[step[1]]!;
  const drawn = acts.draw(step);
  const [target, setTarget] = useState<Target>(() => frame());

  function frame(): Target {
    const { fit } = moment.map;
    if (typeof fit !== "string") return { bounds: [fit[0], fit[2], fit[1], fit[3]] };
    const lit = drawn.filter((d) => d.how === "lit").map((d) => d.see);
    if (fit === "full" || !lit.length) return { bounds: config.views[0]!.bounds };
    const [x, y] = [lit.map((s) => s.longitude), lit.map((s) => s.latitude)];
    return { bounds: [Math.min(...x) - 1, Math.min(...y) - 1, Math.max(...x) + 1, Math.max(...y) + 1] };
  }
  const go = (next: number) => { setAt(Math.max(0, Math.min(steps.length - 1, next))); setNotes(false); };

  useEffect(() => {
    setTarget(frame());
    history.replaceState(null, "", at ? `#${session.id}-${step[1] + 1}` : location.pathname + location.search);
    strip.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
    const open = panel.current?.querySelector<HTMLElement>("[aria-current]");
    panel.current?.scrollTo({ top: step[1] && open ? open.offsetTop - 70 : 0, behavior: "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);
  useEffect(() => {
    if (!playing) return;
    if (at === steps.length - 1) { setPlaying(false); return; }
    const wait = setTimeout(() => go(at + 1), MOMENT_MS);
    return () => clearTimeout(wait);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, at]);
  useEffect(() => {
    const measure = () => setPadding(room());
    const follow = () => setAt(fromAddress());
    const keys = (e: KeyboardEvent) => {
      if ((e.target as Element).closest("button, a, input, summary")) return;
      if (e.key === "ArrowRight") setAt((n) => Math.min(steps.length - 1, n + 1));
      if (e.key === "ArrowLeft") setAt((n) => Math.max(0, n - 1));
      if (e.key === " ") { e.preventDefault(); setPlaying((p) => !p); }
    };
    addEventListener("resize", measure);
    addEventListener("hashchange", follow);
    addEventListener("keydown", keys);
    return () => { removeEventListener("resize", measure); removeEventListener("hashchange", follow); removeEventListener("keydown", keys); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [heading, Diagram] = guide.accused ? (["The accused", OnTrial] as const) : guide.seating ? (["In the nave", Nave] as const) : (["Two councils", TwoCouncils] as const);
  return (
    <div className="atlas council-map acts-map">
      <SiteBar page="councils" />
      <main className="with-panel">
        <h1 className="visually-hidden">The acts of the {config.title}, {config.when}</h1>
        <BaseMap limits={WAY_OUT} target={target} padding={padding} seen={seen} onBackground={() => setDrawer(false)}>
          {(view) => <Scene view={view} acts={acts} step={step} drawn={drawn} config={config} shade={shade} />}
        </BaseMap>

        <div className="search-dock"><button type="button" className="layers-button" aria-expanded={drawer} onClick={() => setDrawer(!drawer)}>Key</button></div>
        <section className={`layers${drawer ? " open" : ""}`} aria-label="What the map shows">
          <h2>On the map now</h2>
          <ul className="legend acts-key">
            {acts.legend(step).map((r) => {
              const c = TONES[r.tone][shade];
              return <li key={r.text}><i style={r.how === "lit" ? { background: c } : { border: `2px solid ${c}`, opacity: r.how === "ghost" ? 0.6 : 1 }} />{r.text}</li>;
            })}
          </ul>
          <h2>{heading}</h2>
          <Diagram acts={acts} step={step} shade={shade} />
        </section>

        <aside className="panel" ref={panel} aria-label="The acts">
          <div className="ways">
            <a className="button-like" href={`./${config.id}.html`}>About the council</a>
            <button type="button" aria-pressed={notes} onClick={() => { setNotes(!notes); panel.current?.scrollTo(0, 0); }}>How this was made</button>
          </div>
          {notes ? <Notes acts={acts} /> : <Reader acts={acts} session={session} open={step[1]} onOpen={(j) => { setPlaying(false); go(at - step[1] + j); }} />}
        </aside>

        <section className="timeline acts-bar" aria-label="Sessions">
          <div className="player">
            <button type="button" aria-label="Back one step" disabled={at === 0} onClick={() => { setPlaying(false); go(at - 1); }}><svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true"><path d="M10 1L3 7l7 6" /></svg></button>
            <button type="button" className="go" onClick={() => { if (!playing && at === steps.length - 1) go(0); setPlaying(!playing); }}>{playing ? "Pause" : "Play"}</button>
            <button type="button" aria-label="Forward one step" disabled={at === steps.length - 1} onClick={() => { setPlaying(false); go(at + 1); }}><svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true"><path d="M2 1l7 6-7 6" /></svg></button>
            <span>Step {at + 1} of {steps.length}</span>
          </div>
          <ol ref={strip}>
            {sessions.map((s, i) => (
              <li key={s.id}>
                <button type="button" title={`${s.label}, ${s.date}: ${s.title}`} aria-current={i === step[0] ? "step" : undefined} onClick={() => { setPlaying(false); go(steps.findIndex(([x]) => x === i)); }}>
                  <b>{s.short}</b><span className="pips">{s.beats.map((b, j) => <i key={b.t} className={i < step[0] || (i === step[0] && j <= step[1]) ? "done" : undefined} />)}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  );
}

function Scene({ view, acts, step, drawn, config, shade }: { view: View; acts: ActsModel; step: Step; drawn: Drawn[]; config: CouncilConfig; shade: "dark" | "light" }) {
  const [tip, setTip] = useState<string | null>(null);
  const put = (s: { longitude: number; latitude: number }) => onScreen(view, { lon: s.longitude, lat: s.latitude });
  const small = view.k < 512 * 2 ** 3.4 ? 0.75 : 1;
  const size = (d: Drawn) => (d.see.rank === "Bishop of a Major See" ? 6.4 : d.see.rank === "Provincial Metropolitan" ? 5 : 4.1) * small * (d.how === "ghost" ? 0.65 : 1);
  const weight = (d: Drawn) => (d.marks.length ? 4 : 0) + (d.see.rank === "Bishop of a Major See" ? 3 : d.see.rank === "Provincial Metropolitan" ? 1 : 0) + (d.how === "lit" ? 1 : 0);
  const dots = drawn.map((d) => ({ d, at: put(d.see), r: size(d) })).sort((a, b) => weight(a.d) - weight(b.d));
  const taken: number[][] = [];
  const least = Math.log2(view.k / 512) < 4.6 ? 3.5 : 1.5;
  const names = [...dots].reverse().flatMap(({ d, at: [x, y], r }) => {
    if (d.how === "ghost" && !d.marks.length) return [];
    if (weight(d) < least) return [];
    const text = config.shortLabels[d.see.id] ?? d.see.see.replace(/\s*[[(].*?[\])]/g, "");
    const box = [x + r + 3, y - 8, x + r + 9 + text.length * 6.9, y + 8];
    if (taken.some((o) => box[0]! < o[2]! && box[2]! > o[0]! && box[1]! < o[3]! && box[3]! > o[1]!)) return [];
    taken.push(box);
    return [<text key={d.see.id} x={x + r + 6} y={y + 4} className={d.marks.length ? "strong" : undefined}>{text}</text>];
  });
  const scene = acts.sessions[step[0]]!.beats[step[1]]!.map;
  const hovered = dots.find(({ d }) => d.see.id === tip);
  return (
    <>
      <svg width={view.width} height={view.height} role="img" aria-label="The sees named at this step">
        <Edges view={view} />
        {acts.linksOf(scene).map((l) => {
          const [x1, y1] = put(acts.byId.get(l.to)!);
          return <g key={l.to} className="acts-links" stroke={TONES[toneOf(l.c)][shade]}>{acts.linked(l).map((s) => { const [x0, y0] = put(s); return <path key={s.id} d={`M${x0},${y0}Q${(x0 + x1) / 2},${(y0 + y1) / 2 - Math.hypot(x1 - x0, y1 - y0) * 0.12} ${x1},${y1}`} />; })}</g>;
        })}
        <g className="sees">
          {dots.map(({ d, at: [x, y], r }) => {
            const c = TONES[d.tone][shade];
            return (
              <g key={d.see.id} data-see={d.see.id} data-how={d.how} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} onPointerEnter={() => setTip(d.see.id)} onPointerLeave={() => setTip(null)}>
                <circle r="10" fill="transparent" />
                {d.marks.map((h, i) => <circle key={i} r={r + 4 + i * 3} fill="none" stroke={TONES[toneOf(h.c)][shade]} strokeWidth={h.ring ? 1.5 : 2.2} />)}
                <circle r={r} fill={d.how === "lit" ? c : d.how === "hollow" ? "var(--halo)" : "transparent"} stroke={d.how === "lit" ? "var(--halo)" : c} strokeWidth={d.how === "lit" ? 0.9 : 1.2} opacity={d.how === "ghost" ? 0.55 : 1} />
                {d.marks.some((h) => h.x) && <path className="cross" stroke="var(--halo)" d={`M${-r * 0.55},${-r * 0.55}L${r * 0.55},${r * 0.55}M${r * 0.55},${-r * 0.55}L${-r * 0.55},${r * 0.55}`} />}
              </g>
            );
          })}
        </g>
        <g className="see-names">{names}</g>
      </svg>
      {hovered && (
        <div className="glass hover-card" style={{ left: Math.min(hovered.at[0] + 16, view.width - 270), top: hovered.at[1] + 16 }}>
          <b>{hovered.d.see.see}</b><span>{hovered.d.see.bishop}</span><span>{hovered.d.see.province}, {hovered.d.see.diocese}</span>
          {acts.side(hovered.d.see) && <span>{acts.side(hovered.d.see)![2]}</span>}
        </div>
      )}
    </>
  );
}

function Reader({ acts: { guide }, session: s, open, onOpen }: { acts: ActsModel; session: Session; open: number; onOpen: (moment: number) => void }) {
  const kind = s.list && guide.kinds[s.list.kind];
  const cite = (q: Quote) => `${guide.book}, ${q.vol ? `vol. ${q.vol}, ` : ""}p. ${q.page}${q.cite ? ` (${q.cite})` : ""}${q.doc ? `, doc. ${q.doc}` : ""}`;
  const by = (text: string) => text.replaceAll("P&G", guide.book);
  return (
    <article className="session">
      <header>
        <p>{s.label}, {s.date}</p>
        <h2>{s.title}</h2>
        {s.datenote && <p>{by(s.datenote)}</p>}
        <p>{s.presided ? (/^No /.test(s.presided) ? s.presided : `Presided: ${s.presided.replace(/^Not /, "not ")}`) : `In the chair: ${s.chair}`}. {s.place}{s.docs && `, ${s.docs}`}.</p>
        {s.nums && <p>Numbered {s.nums.lat} in the Latin acts, {s.nums.gk} in the Greek and {s.nums.lib} in Liberatus.</p>}
      </header>
      <p className="lead">{by(s.summary)}</p>
      <p className="proof">After {guide.book}, {typeof s.intro === "string" ? pages(s.intro) : `vol. ${s.intro[0]}, ${pages(s.intro[1])}`}.</p>
      <ol className="moments">
        {s.beats.map((b, j) => (
          <li key={b.t} aria-current={j === open ? "step" : undefined}>
            <button type="button" className="plain" aria-expanded={j === open} onClick={() => onOpen(j)}><b>{b.t}</b><span>{b.ref}</span></button>
            {j === open && (
              <div>
                <p>{by(b.text)}</p>
                {b.quote && <blockquote><p>“{b.quote.q}”</p><footer className="proof">{b.quote.who && `${by(b.quote.who)}. `}{cite(b.quote)}</footer></blockquote>}
                {b.src && <p className="proof">{guide.book}, {typeof b.src === "string" ? pages(b.src) : `vol. ${b.src.vol}, ${pages(b.src.page)}`}.</p>}
              </div>
            )}
          </li>
        ))}
      </ol>
      <section>
        <h3>Who is on the map</h3>
        {s.list && kind ? <p>{s.list.mapped} sees from the list at {s.list.ref}{s.list.n ? `, which has ${s.list.n} names` : ""}. {kind[0]}. {kind[1]}</p> : <p>No list of names survives for this session.</p>}
      </section>
    </article>
  );
}

function Notes({ acts: { guide } }: { acts: ActsModel }) {
  return (
    <article>
      <header><h2>How this was made</h2></header>
      {guide.about.filter((a) => a.text.length).map((a) => (a.closed
        ? <details key={a.title} className="part"><summary>{a.title} <span>{a.text.length}</span></summary><div>{a.text.map((t) => <p key={t} className="gap">{t}</p>)}</div></details>
        : <section key={a.title}><h3>{a.title}</h3>{a.text.map((t) => <p key={t} className="gap">{t}</p>)}</section>))}
      <p><a href={`./data/${guide.council.replaceAll("-", "_")}_acts.json`}>Get the data behind these steps (JSON)</a></p>
    </article>
  );
}
