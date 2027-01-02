import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import logo from "./brand/halo.svg?raw";
import { between, ease, frame, progress, type Pad } from "./camera";
import { Edges } from "./Edges";
import { mercator, onScreen, relief, RELIEF, still, wide, WIDE, type View } from "./ground";
import { Painting } from "./Painting";
import athanasius from "./portraits/athanasius.webp";
import maximus from "./portraits/maximus.webp";
import palamas from "./portraits/gregory-palamas.webp";
import { councilById, councils, pageOf } from "./site";
import { CLOSE, roadsOf, sees, startOf, stops, TOTAL, within, type Road, type Spot } from "./stops";

/* The scrolling opening of the home page. One number, how far the reader has scrolled, decides everything on the screen,
   so scrolling back undoes it. The stage stays in place while the page moves past. */

const everywhere = Object.values(sees).flat().map(([lon, lat]) => mercator(lon, lat));
const nicaea = councilById.get("nicaea-325")!;
const HOST = nicaea.host;
const ALEXANDRIA: Spot = [29.909773, 31.201435];

/* The first part of the scroll, from 0 to 1: the opening and Nicaea. The stops after it are in stops.ts. */
const AT = { leave: 0.05, near: 0.27, year: 0.2, stay: 0.36, back: 0.6, gather: [0.4, 0.68], life: 0.74, end: 0.9 } as const;
/* For readers who have asked for less motion, the scroll goes from one still picture to the next. */
const STILLS = [0, 0.32, 0.7, 0.98, ...stops.map((_, i) => startOf(i) + 0.33), TOTAL];
const rail = [{ year: "325", at: 0.32 }, ...stops.map((s, i) => ({ year: `${s.year}`, at: startOf(i) + 0.2 })), { year: "Today", at: TOTAL }];

const roads = roadsOf("nicaea-325", HOST);
const [AX, AY] = mercator(...ALEXANDRIA);
const own = (r: Road) => Math.hypot(r.x - AX, r.y - AY) < 0.00003;

export function Journey({ shade }: { shade: "dark" | "light" }) {
  const stage = useRef<HTMLElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [p, setP] = useState(0);

  useLayoutEffect(() => {
    const pin = stage.current!.firstElementChild!;
    const watch = new ResizeObserver(() => setSize({ w: pin.clientWidth, h: pin.clientHeight }));
    watch.observe(pin);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    let raf = 0;
    let now = -1;
    const goal = () => {
      const box = stage.current!.getBoundingClientRect();
      const t = progress(-box.top, 0, box.height - innerHeight) * TOTAL;
      return still() ? STILLS.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a)) : t;
    };
    /* The picture follows the finger with a little give, which hides the steps of a mouse wheel. */
    const step = () => {
      const to = goal();
      now = now < 0 || still() || Math.abs(to - now) < 0.0004 ? to : now + (to - now) * 0.16;
      setP(now);
      raf = now === to ? 0 : requestAnimationFrame(step);
    };
    const wake = () => { raf ||= requestAnimationFrame(step); };
    wake();
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", wake);
    return () => { cancelAnimationFrame(raf); removeEventListener("scroll", wake); removeEventListener("resize", wake); };
  }, []);

  const shots = useMemo(() => {
    if (!size) return null;
    const { w, h } = size;
    const phone = w <= 860;
    const pad: Pad = phone ? { left: 26, right: 26, top: 90, bottom: h * 0.5 } : { left: Math.min(600, w * 0.42), right: 80, top: 90, bottom: 80 };
    const world = frame([[phone ? 6 : -30, 24], [phone ? 46 : 52, 56]], w, h, { left: 0, right: 0, top: 0, bottom: 0 });
    const shots: { from: number; to: number; view: View }[] = [{ from: 0, to: 0, view: world }];
    const add = (from: number, to: number, view: View) => shots.push({ from, to, view });
    add(AT.leave, AT.near, frame([[HOST[0] - 3.4, HOST[1] - 2], [HOST[0] + 3.4, HOST[1] + 2]], w, h, pad));
    add(AT.stay, AT.back, phone ? frame([[17, 27], [44, 45]], w, h, pad) : frame(sees["nicaea-325"]!, w, h, pad));
    add(AT.back + 0.1, AT.end, frame([[22, 29.4], [38, 42.4]], w, h, pad));
    stops.forEach((s, i) => {
      const parts = (phone && s.phone) || [{ from: 0, box: s.box }];
      /* The words about a saint are longer, and on a phone they take more of the screen. */
      const clear = phone && s.phone ? { ...pad, bottom: Math.max(pad.bottom, 470) } : pad;
      for (const part of parts) add(startOf(i + part.from), startOf(i + part.from) + (part.from ? 0.07 : 0.13), frame(part.box, w, h, clear, 7));
    });
    add(CLOSE, CLOSE + 0.22, world);
    return shots;
  }, [size]);

  let view: View | null = null;
  if (shots) {
    const i = shots.findLastIndex((s) => p >= s.from);
    const { from, to, view: here } = shots[i]!;
    view = i === 0 ? here : between(shots[i - 1]!.view, here, ease(progress(p, from, to)));
  }
  const on = (from: number, to: number) => (p >= from && p < to ? "beat on" : "beat");
  /* A card comes when the map has nearly arrived, and leaves as the next stop begins. */
  const stop = (id: string) => { const i = stops.findIndex((s) => s.id === id); return `${on(startOf(i) + 0.08, startOf(i + 1))} sheet vellum`; };
  const go = (to: number) => {
    const el = stage.current!;
    scrollTo({ top: el.offsetTop + (to / TOTAL) * (el.offsetHeight - innerHeight), behavior: "instant" });
  };
  const here = rail.findLastIndex((r) => p >= r.at - 0.14);
  return (
    <section className="journey" style={{ "--length": TOTAL } as React.CSSProperties} ref={stage} id="top" aria-label="The opening">
      <div className="pin">
        <div className="plate" aria-hidden="true">
          {view && (
            <>
              <Painting view={view} tiles={WIDE} src={wide[shade]} />
              <Painting view={view} tiles={RELIEF} src={relief[shade]} />
              <svg width={view.width} height={view.height}><Edges view={view} /></svg>
              <Lights view={view} p={p} shade={shade} />
              <Names view={view} p={p} />
            </>
          )}
        </div>
        <div className={`${on(-1, 0.11)} title-beat`}>
          <h1 className="logo"><span className="visually-hidden">Oikoumene: A Historical Atlas of the Christian World</span><span aria-hidden="true" dangerouslySetInnerHTML={{ __html: logo }} /></h1>
          <p className="saying">Every name on a council list was a <em>place</em>.</p>
          <p className="ways-in"><a className="door" href="./atlas.html">Open the map</a><span className="cue">Or scroll, and start at Nicaea</span></p>
        </div>
        <p className={`${on(AT.year, 1)} great-year`} aria-hidden="true">325</p>
        {stops.map((s, i) => <p key={s.id} className={`${on(startOf(i) + 0.04, startOf(i + 1))} great-year`} aria-hidden="true">{s.year}</p>)}
        <article className={`${on(0.27, 0.45)} sheet vellum`}>
          <p className="when">Summer 325</p>
          <h2>Nicaea</h2>
          <p>Constantine called the bishops together over the teaching of Arius, a priest of Alexandria.</p>
        </article>
        <article className={`${on(0.45, AT.life)} sheet vellum`}>
          <p className="when">Who came</p>
          <h2>{nicaea.count} sees</h2>
          <p>The original signatures are lost, but later copies of the list name bishops from Spain to Persia. Each light on the map is one of their cities.</p>
          <p><a href={pageOf(nicaea.id)}>See everyone who came to Nicaea</a></p>
        </article>
        <article className={`${on(AT.life, 1)} sheet vellum with-face`}>
          <img src={athanasius} width="760" height="886" alt="St. Athanasius of Alexandria, a new picture that follows a later icon" />
          <p className="when">From Alexandria</p>
          <h2>St. Athanasius</h2>
          <p>He was at Nicaea as a deacon. Three years later he became bishop of Alexandria, and he spent much of his life defending what the council had confessed.</p>
          <p><a href="./atlas.html#map--athanasius">Follow his life on the map</a></p>
        </article>
        <article className={stop("constantinople-381")}>
          <p className="when">381</p>
          <h2>Constantinople</h2>
          <p>Fifty-six years later the emperor Theodosius called the bishops of the East to his capital, and they confirmed the faith of Nicaea.</p>
          <p>The Nicene Creed, in the longer form that churches say today, comes down to us under the name of this council.</p>
          <p><a href={pageOf("constantinople-381")}>See who came</a></p>
        </article>
        <article className={stop("ephesus-431")}>
          <p className="when">Summer 431</p>
          <h2>Ephesus</h2>
          <p>St. Cyril of Alexandria opened the council before John of Antioch had arrived, and Nestorius, the bishop of Constantinople, was deposed at the first session. John then held a council of his own in the same city.</p>
          <p className="key"><span><i />Cyril’s council</span><span className="other"><i />John’s council</span></p>
          <p>Watch the roads that change color. Thirty bishops who first stood apart from Cyril went over to him.</p>
          <p><a href={pageOf("ephesus-431")}>See both sides</a></p>
        </article>
        <article className={stop("chalcedon-451")}>
          <p className="when">October 451</p>
          <h2>Chalcedon</h2>
          <p>The council confessed one Christ, known in two natures, without confusion and without division. The Oriental Orthodox churches do not receive it, and the two sides are still not in communion.</p>
          <p className="key"><span className="other"><i />Thirteen bishops, all but one from Egypt, who would not sign the letter of Pope Leo</span></p>
          <p><a href={pageOf("chalcedon-451")}>See where each bishop stood</a></p>
        </article>
        <article className={`${stop("maximus")} with-face`}>
          <img src={maximus} width="760" height="890" alt="St. Maximus the Confessor, a new picture that follows a later icon" />
          <p className="when">645 to 662</p>
          <h2>St. Maximus</h2>
          <p>He was a monk who had fled to Africa from the wars in the East. He went on teaching that Christ has a human will as well as a divine one after the emperor had forbidden the question.</p>
          <p>In 662 a council in Constantinople condemned him. His tongue and right hand were cut off, and he died in exile in the Caucasus that August. The council of 680 and 681 taught what he had taught.</p>
          <p><a href="./atlas.html#map--maximus">Follow his life on the map</a></p>
        </article>
        <article className={stop("nicaea-787")}>
          <p className="when">Autumn 787</p>
          <h2>Nicaea again</h2>
          <p>A council in 754 had condemned the icons of Christ and the saints. The bishops who met at Nicaea restored them to the churches, and bishops who had opposed the icons asked to be taken back.</p>
          <p><a href={pageOf("nicaea-787")}>See who came</a></p>
        </article>
        <article className={`${stop("palamas")} with-face`}>
          <img src={palamas} width="760" height="890" alt="St. Gregory Palamas, a new picture in the style of an icon" />
          <p className="when">1319 to 1351</p>
          <h2>St. Gregory Palamas</h2>
          <p>He left the imperial court for Mount Athos. He first wrote against Barlaam of Calabria over whether anything about God can be proved. When Barlaam went on to attack the way the monks of Athos prayed, he defended them, and taught that God’s essence stays beyond us while his energies can be shared.</p>
          <p>A council in Constantinople upheld his teaching in 1351.</p>
          <p><a href="./atlas.html#map">Follow his life on the map</a></p>
        </article>
        <div className={`${on(CLOSE + 0.12, TOTAL + 1)} closing-beat`}>
          <p className="saying">Every light is a city on the list of one of {councils.length} councils and synods.</p>
          <p className="ways-in"><a className="door" href="./atlas.html">Open the map</a><span className="cue">Or keep scrolling to find a council</span></p>
        </div>
        <nav className="rail" aria-label="Stops of the story">
          {rail.map((r, i) => <button key={r.year} type="button" aria-current={i === here ? "step" : undefined} onClick={() => go(r.at)}><span>{r.year}</span></button>)}
        </nav>
      </div>
    </section>
  );
}

function Names({ view, p }: { view: View; p: number }) {
  const label = (key: string, text: string, [lon, lat]: Spot, dy: number, opacity: number, beside = false) => {
    if (opacity <= 0) return null;
    const [x, y] = onScreen(view, { lon, lat });
    return <text key={key} x={beside ? x + 16 : x} y={y + dy} textAnchor={beside ? "start" : "middle"} opacity={opacity}>{text}</text>;
  };
  const first = 1 - progress(p, 1, 1.04);
  return (
    <svg className="journey-names" width={view.width} height={view.height}>
      {label("nicaea", "Nicaea", HOST, -22, progress(p, 0.18, 0.25) * first)}
      {label("alexandria", "Alexandria", ALEXANDRIA, 30, progress(p, AT.life, AT.life + 0.06) * first)}
      {stops.map((s, i) => {
        const u = within(i, p);
        if (u <= 0 || u >= 1.12) return null;
        /* On a phone Lemnos lies too near Mount Athos for both names. */
        return s.names.filter((n) => n.text !== "Lemnos" || view.width > 600).map((n) => label(s.id + n.text, n.text, n.at, n.put === "below" ? 36 : n.put ? 12 : -20, progress(u, n.from, n.from + 0.1) * (1 - progress(u, 1, 1.1)), n.put === "beside"));
      })}
    </svg>
  );
}

/* All the sees of the atlas as lights in the night, then the bishops of each council on their way, and the roads of the saints. */
function Lights({ view, p, shade }: { view: View; p: number; shade: "dark" | "light" }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const el = canvas.current!;
    const dpr = Math.min(devicePixelRatio, 2);
    const [w, h] = [view.width * dpr, view.height * dpr];
    if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
    const c = el.getContext("2d")!;
    const style = getComputedStyle(el);
    const [gold, ink, other] = ["--gold", "--ink", "--ally"].map((name) => style.getPropertyValue(name)) as [string, string, string];
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, view.width, view.height);
    const X = (x: number) => x * view.k + view.left;
    const Y = (y: number) => y * view.k + view.top;
    const dot = (x: number, y: number, r: number) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); };
    /* The first part of a curve, up to where the traveller is. */
    const along = (x0: number, y0: number, bx: number, by: number, x1: number, y1: number, t: number) => {
      const [mx, my] = [x0 + (bx - x0) * t, y0 + (by - y0) * t];
      const end = [mx + (bx + (x1 - bx) * t - mx) * t, my + (by + (y1 - by) * t - my) * t] as const;
      c.moveTo(x0, y0);
      c.quadraticCurveTo(mx, my, ...end);
      return end;
    };

    const rest = 1 - 0.9 * progress(p, 0.12, 0.34) + 0.9 * progress(p, CLOSE, CLOSE + 0.2);
    c.fillStyle = gold;
    for (const [r, a] of [[4.6, 0.1], [1.5, 0.85]] as const) {
      c.globalAlpha = a * rest;
      c.beginPath();
      for (const [x, y] of everywhere) dot(X(x), Y(y), r);
      c.fill();
    }

    /* Bishops on their way to a council. Everyone arrives by the end, and those from farther away set out first. */
    const gather = (list: Road[], alpha: number, come: number, late: number, look: (r: Road) => { color: string; strong?: number; thick?: number }) => {
      if (alpha <= 0) return;
      const farthest = Math.max(...list.map((r) => r.far));
      for (const r of list) {
        const { color, strong = 1, thick = 1 } = look(r);
        const t = r.side === "a" ? 0 : ease(progress(progress(come, late * (1 - r.far / farthest), 1), 0, 1));
        const [x0, y0] = [X(r.x), Y(r.y)];
        if (t > 0) {
          c.beginPath();
          const [ex, ey] = along(x0, y0, X(r.bx), Y(r.by), X(r.hx), Y(r.hy), t);
          c.strokeStyle = color;
          c.lineWidth = thick;
          c.globalAlpha = Math.min(1, 0.45 * thick) * strong * alpha;
          c.stroke();
          if (t < 1) { c.beginPath(); dot(ex, ey, 2.2); c.fillStyle = ink; c.globalAlpha = 0.95 * alpha; c.fill(); }
        }
        c.beginPath();
        dot(x0, y0, 3.2);
        c.fillStyle = color;
        c.globalAlpha = alpha * strong * (r.side === "a" ? 0.4 : 1);
        c.fill();
      }
    };
    const seat = ([lon, lat]: Spot, alpha: number, size: number) => {
      if (alpha <= 0) return;
      const [x, y] = onScreen(view, { lon, lat });
      const reach = 40 + 40 * size;
      const glow = c.createRadialGradient(x, y, 0, x, y, reach);
      glow.addColorStop(0, gold);
      glow.addColorStop(1, `${gold.trim()}00`);
      c.globalAlpha = 0.55 * alpha;
      c.fillStyle = glow;
      c.fillRect(x - reach, y - reach, reach * 2, reach * 2);
      c.globalAlpha = alpha;
      c.beginPath(); dot(x, y, 4); c.fillStyle = ink; c.fill();
      c.beginPath(); dot(x, y, 11); c.strokeStyle = gold; c.lineWidth = 2; c.stroke();
    };

    const first = 1 - progress(p, 1, 1.05);
    const life = progress(p, AT.life, AT.end);
    gather(roads, progress(p, 0.36, 0.44) * first, progress(p, ...AT.gather), 0.35, (r) => (own(r) ? { color: gold, thick: 1 + 1.6 * life } : { color: gold, strong: 1 - 0.75 * life }));
    seat(HOST, progress(p, 0.14, 0.24) * first, progress(p, ...AT.gather));

    stops.forEach((s, i) => {
      const u = within(i, p);
      if (u <= 0 || u >= 1.14) return;
      const alpha = progress(u, 0.08, 0.25) * (1 - progress(u, 1, 1.14));
      if (s.roads) {
        /* At Ephesus some come for one side and end on the other. */
        const turned = u > 0.78;
        gather(s.roads, alpha, progress(u, 0.2, 0.72), 0.35, (r) => (r.side === "j" || (r.side === "b" && !turned) ? { color: other, thick: 1.3 } : r.side === "n" ? { color: other, thick: 2 } : { color: gold, thick: r.side === "b" ? 1.6 : 1 }));
        seat(s.host!, alpha, progress(u, 0.2, 0.72));
        return;
      }
      const at = s.road!.map(([lon, lat]) => onScreen(view, { lon, lat }));
      const gone = progress(u, 0.18, 0.86) * (at.length - 1);
      c.strokeStyle = gold;
      c.lineWidth = 2.6;
      c.lineCap = "round";
      c.globalAlpha = alpha;
      let end = at[0]! as readonly [number, number];
      c.beginPath();
      for (let j = 0; j < Math.min(gone, at.length - 1); j++) {
        const [[x0, y0], [x1, y1]] = [at[j]!, at[j + 1]!];
        /* It bends to one side of the way it goes, so that a road out and a road back lie apart. */
        end = along(x0, y0, (x0 + x1) / 2 + (y1 - y0) * 0.22, (y0 + y1) / 2 - (x1 - x0) * 0.22, x1, y1, ease(Math.min(1, gone - j)));
      }
      c.stroke();
      c.beginPath();
      at.forEach(([x, y], j) => { if (gone >= j) dot(x, y, 5); });
      c.fillStyle = gold;
      c.fill();
      c.beginPath(); dot(...end, 6); c.fillStyle = ink; c.fill();
      c.beginPath(); dot(...end, 12); c.lineWidth = 2; c.stroke();
    });
    c.globalAlpha = 1;
  }, [view, p, shade]);
  return <canvas ref={canvas} />;
}
