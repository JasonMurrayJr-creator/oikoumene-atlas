import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import points from "../data/site/points.json";
import logo from "./brand/halo.svg?raw";
import { between, ease, frame, progress, type Pad } from "./camera";
import { Edges } from "./Edges";
import { mercator, onScreen, relief, RELIEF, still, wide, WIDE, type View } from "./ground";
import { Painting } from "./Painting";
import athanasius from "./portraits/athanasius.webp";
import { councilById, pageOf } from "./site";

/* The scrolling opening of the home page. One number, how far the reader has scrolled, decides everything on the screen,
   so scrolling back undoes it. The stage stays in place while the page moves past. */

type Spot = [number, number];
const sees = points as unknown as Record<string, Spot[]>;
const everywhere = Object.values(sees).flat().map(([lon, lat]) => mercator(lon, lat));
const nicaea = councilById.get("nicaea-325")!;
const HOST = nicaea.host;
const ALEXANDRIA: Spot = [29.909773, 31.201435];

/* The parts of the scroll, from 0 to 1. */
const AT = { leave: 0.05, near: 0.27, year: 0.2, stay: 0.36, back: 0.6, gather: [0.4, 0.68], life: 0.74, end: 0.9 } as const;
/* For readers who have asked for less motion, the scroll goes from one still picture to the next. */
const STILLS = [0, 0.32, 0.7, 1];

const roads = sees["nicaea-325"]!.map(([lon, lat]) => {
  const [x, y] = mercator(lon, lat);
  const [hx, hy] = mercator(...HOST);
  return { x, y, hx, hy, bx: (x + hx) / 2 + (hy - y) * 0.12, by: (y + hy) / 2 - Math.abs(hx - x) * 0.12, far: Math.hypot(x - hx, y - hy), own: Math.hypot(lon - ALEXANDRIA[0], lat - ALEXANDRIA[1]) < 0.01 };
});
const farthest = Math.max(...roads.map((r) => r.far));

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
      const t = progress(-box.top, 0, box.height - innerHeight);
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
    return {
      world,
      near: frame([[HOST[0] - 3.4, HOST[1] - 2], [HOST[0] + 3.4, HOST[1] + 2]], w, h, pad),
      all: phone ? frame([[17, 27], [44, 45]], w, h, pad) : frame(sees["nicaea-325"]!, w, h, pad),
      life: frame([[22, 29.4], [38, 42.4]], w, h, pad),
    };
  }, [size]);

  let view: View | null = null;
  if (shots) {
    view = p < AT.near ? between(shots.world, shots.near, ease(progress(p, AT.leave, AT.near)))
      : p < AT.back ? between(shots.near, shots.all, ease(progress(p, AT.stay, AT.back)))
        : between(shots.all, shots.life, ease(progress(p, AT.back + 0.1, AT.end)));
  }
  const on = (from: number, to = 2) => (p >= from && p < to ? "beat on" : "beat");
  return (
    <section className="journey" ref={stage} id="top" aria-label="The opening">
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
        <p className={`${on(AT.year)} great-year`} aria-hidden="true">325</p>
        <article className={`${on(0.27, 0.45)} sheet vellum`}>
          <p className="when">Summer 325</p>
          <h2>Nicaea</h2>
          <p>Constantine called the bishops together over the teaching of Arius, a priest of Alexandria.</p>
        </article>
        <article className={`${on(0.45, AT.life)} sheet vellum`}>
          <p className="when">Who came</p>
          <h2>{nicaea.count} sees</h2>
          <p>The original signatures are lost, but later copies of the list name bishops from Spain to Persia. Each light on the map is one of their towns.</p>
          <p><a href={pageOf(nicaea.id)}>See everyone who came to Nicaea</a></p>
        </article>
        <article className={`${on(AT.life)} sheet vellum with-face`}>
          <img src={athanasius} width="760" height="886" alt="St. Athanasius of Alexandria, a new picture that follows a later icon" />
          <p className="when">From Alexandria</p>
          <h2>St. Athanasius</h2>
          <p>He was at Nicaea as a deacon. Three years later he became bishop of Alexandria, and he spent much of his life defending what the council had confessed.</p>
          <p><a href="./atlas.html#map--athanasius">Follow his life on the map</a></p>
        </article>
      </div>
    </section>
  );
}

function Names({ view, p }: { view: View; p: number }) {
  const [x, y] = onScreen(view, { lon: HOST[0], lat: HOST[1] });
  const [ax, ay] = onScreen(view, { lon: ALEXANDRIA[0], lat: ALEXANDRIA[1] });
  return (
    <svg className="journey-names" width={view.width} height={view.height}>
      <text x={x} y={y - 22} textAnchor="middle" opacity={progress(p, 0.18, 0.25)}>Nicaea</text>
      <text x={ax} y={ay + 30} textAnchor="middle" opacity={progress(p, AT.life, AT.life + 0.06)}>Alexandria</text>
    </svg>
  );
}

/* All the sees of the atlas as lights in the night, and then the bishops of Nicaea on their way there. */
function Lights({ view, p, shade }: { view: View; p: number; shade: "dark" | "light" }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const el = canvas.current!;
    const dpr = Math.min(devicePixelRatio, 2);
    const [w, h] = [view.width * dpr, view.height * dpr];
    if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
    const c = el.getContext("2d")!;
    const style = getComputedStyle(el);
    const [gold, ink] = [style.getPropertyValue("--gold"), style.getPropertyValue("--ink")];
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, view.width, view.height);
    const X = (x: number) => x * view.k + view.left;
    const Y = (y: number) => y * view.k + view.top;
    const dot = (x: number, y: number, r: number) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); };

    const rest = 1 - 0.9 * progress(p, 0.12, 0.34);
    if (rest > 0) {
      c.fillStyle = gold;
      for (const [r, a] of [[4.6, 0.1], [1.5, 0.85]] as const) {
        c.globalAlpha = a * rest;
        c.beginPath();
        for (const [x, y] of everywhere) dot(X(x), Y(y), r);
        c.fill();
      }
    }

    const shown = progress(p, 0.36, 0.44);
    if (shown > 0) {
      const life = progress(p, AT.life, AT.end);
      for (const r of roads) {
        /* Everyone arrives by the end, and those from farther away set out first. */
        const late = 0.35 * (1 - r.far / farthest);
        const t = ease(progress(progress(p, ...AT.gather), late, 1));
        const [x0, y0, x1, y1, bx, by] = [X(r.x), Y(r.y), X(r.hx), Y(r.hy), X(r.bx), Y(r.by)];
        const strong = r.own ? 1 : 1 - 0.75 * life;
        if (t > 0) {
          /* The first part of the curve, up to where the traveller is. */
          const [mx, my] = [x0 + (bx - x0) * t, y0 + (by - y0) * t];
          const [ex, ey] = [mx + (bx + (x1 - bx) * t - mx) * t, my + (by + (y1 - by) * t - my) * t];
          c.beginPath();
          c.moveTo(x0, y0);
          c.quadraticCurveTo(mx, my, ex, ey);
          c.strokeStyle = gold;
          c.lineWidth = r.own ? 1 + 1.6 * life : 1;
          c.globalAlpha = (r.own ? 0.45 + 0.55 * life : 0.45) * strong;
          c.stroke();
          if (t < 1) { c.beginPath(); dot(ex, ey, 2.2); c.fillStyle = ink; c.globalAlpha = 0.95; c.fill(); }
        }
        c.beginPath();
        dot(x0, y0, 3.2);
        c.fillStyle = gold;
        c.globalAlpha = shown * strong;
        c.fill();
      }
    }

    const host = progress(p, 0.14, 0.24);
    if (host > 0) {
      const [x, y] = [X(roads[0]!.hx), Y(roads[0]!.hy)];
      const reach = 40 + 40 * progress(p, ...AT.gather);
      const glow = c.createRadialGradient(x, y, 0, x, y, reach);
      glow.addColorStop(0, gold);
      glow.addColorStop(1, `${gold.trim()}00`);
      c.globalAlpha = 0.55 * host;
      c.fillStyle = glow;
      c.fillRect(x - reach, y - reach, reach * 2, reach * 2);
      c.globalAlpha = host;
      c.beginPath(); dot(x, y, 4); c.fillStyle = ink; c.fill();
      c.beginPath(); dot(x, y, 11); c.strokeStyle = gold; c.lineWidth = 2; c.stroke();
    }
    c.globalAlpha = 1;
  }, [view, p, shade]);
  return <canvas ref={canvas} />;
}
