import { useEffect, useMemo, useRef, useState } from "react";
import { config } from "./council-data";
import { councils, isOn, kinds, links, PALAMAS, people, route, sees, stayAt, type Council, type Kind, type Point, type Selection } from "./atlas-data";
import { onScreen, type View } from "./BaseMap";
import portrait from "./palamas.jpg";

export interface Shown { kinds: Set<Kind>; councils: Set<string>; journey: boolean; people: boolean }
type XY = [number, number];

const GREEK: Record<string, string> = {
  barlaam: "Βα", akindynos: "Ακ", kalekas: "Ιω", gregoras: "Γρ", "matthew-ephesus": "Μα", "joseph-ganos": "Ιωσ", dexios: "Δε", choumnaina: "Ευ", prochoros: "Πρ",
  "demetrios-kydones": "Δη", isidore: "Ισ", philotheos: "Φι", kallistos: "Κα", kantakouzenos: "Ιω", "andronikos-iii": "Αν", anna: "Αννα", "john-v": "Ιω", dusan: "Στ",
  metochites: "Θε", theoleptos: "Θε", nikodemos: "Νι", dorotheos: "Δω", makarios: "Μα", dishypatos: "Δα", kalothetos: "Ιωσ", "gregory-sinai": "Γρ", "neilos-kabasilas": "Νε", taronites: "Τα",
};
export const monogram = (id: string) => GREEK[id.replace("person:", "")] ?? "";

/* A short name for under the medallion. */
const SHORT: Record<string, string> = {
  "person:kalekas": "John Kalekas", "person:kantakouzenos": "Kantakouzenos", "person:gregory-palamas": "Gregory Palamas", "person:barlaam": "Barlaam", "person:akindynos": "Akindynos",
  "person:gregoras": "Gregoras", "person:dexios": "Dexios", "person:choumnaina": "Choumnaina", "person:isidore": "Isidore", "person:philotheos": "Philotheos", "person:metochites": "Metochites",
  "person:theoleptos": "Theoleptos", "person:nikodemos": "Nikodemos", "person:dorotheos": "Dorotheos", "person:makarios": "Makarios", "person:dishypatos": "David Dishypatos",
  "person:kalothetos": "Joseph Kalothetos", "person:anna": "Empress Anna", "person:john-v": "John V", "person:prochoros": "Prochoros", "person:demetrios-kydones": "Demetrios Kydones",
};
export const shortName = (id: string, name: string) => SHORT[id] ?? name;

/* How a person stands to Palamas, for the colour of the ring. */
export const standing = (id: string): Kind | "self" => {
  if (id === PALAMAS) return "self";
  const own = links.filter((l) => (l.from === id && l.to === PALAMAS) || (l.to === id && l.from === PALAMAS));
  return kinds.find((k) => k.id !== "teacher" && own.some((l) => l.kind === k.id))?.id ?? "teacher";
};

/* The stay he is at, or the one he is heading for. The others make room for him there. */
const berth = (t: number | null) => (t === null ? undefined : route.find((s) => t <= s.time.to)) ?? route.at(-1)!;

/* Where Palamas is at a moment: at a stay, or on the way to the next one. */
export function palamasAt(t: number | null): Point & { moving: boolean } {
  const at = (i: number): Point => ({ lon: route[i]!.place.lon!, lat: route[i]!.place.lat! });
  if (t === null || t >= route.at(-1)!.time.from) return { ...at(route.length - 1), moving: false };
  const i = route.findLastIndex((s) => s.time.from <= t);
  const here = route[i]!;
  const next = route[i + 1]!;
  if (t <= here.time.to) return { ...at(i), moving: false };
  const f = (t - here.time.to) / (next.time.from - here.time.to);
  const [a, b] = [at(i), at(i + 1)];
  const c = bend([a.lon, a.lat], [b.lon, b.lat], 0.16);
  const mix = (p: number, q: number, r: number) => (1 - f) ** 2 * p + 2 * f * (1 - f) * q + f ** 2 * r;
  return { lon: mix(a.lon, c[0], b.lon), lat: mix(a.lat, c[1], b.lat), moving: true };
}

/* The handle of a gentle curve between two points. */
const bend = ([x0, y0]: XY, [x1, y1]: XY, amount: number): XY => [(x0 + x1) / 2 - (y1 - y0) * amount, (y0 + y1) / 2 + (x1 - x0) * amount];
const curve = (a: XY, b: XY, amount: number) => {
  const c = bend(a, b, amount);
  return `M${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
};

/* Fans people out around the place they belong to, so none covers another. */
function spread(nodes: { id: string; at: XY }[], keepClear: XY, compact: boolean): Record<string, XY> {
  const [w, h] = compact ? [72, 60] : [100, 72];
  const groups = new Map<string, { id: string; at: XY }[]>();
  for (const n of nodes) {
    const near = [...groups.values()].find((g) => Math.hypot(g[0]!.at[0] - n.at[0], g[0]!.at[1] - n.at[1]) < 60);
    if (near) near.push(n);
    else groups.set(n.id, [n]);
  }
  const all = [...groups.values()].flatMap((group) =>
    group.map((n, i) => {
      const ring = Math.floor(i / 8);
      const share = Math.min(8, group.length - ring * 8);
      const angle = -Math.PI / 2 + ((i % 8) + ring * 0.5) * ((2 * Math.PI) / share);
      const r = group.length === 1 ? 44 : 78 + ring * 66;
      return { ...n, x: n.at[0] + Math.cos(angle) * r * 1.15, y: n.at[1] + Math.sin(angle) * r };
    }),
  );
  for (let round = 0; round < 160; round++) {
    for (const n of all) {
      n.x += (n.at[0] - n.x) * 0.018;
      n.y += (n.at[1] - n.y) * 0.018;
    }
    for (let i = 0; i < all.length; i++) {
      const a = all[i]!;
      for (let j = i + 1; j < all.length; j++) {
        const b = all[j]!;
        const dx = (b.x - a.x || 0.5) / w;
        const dy = (b.y - a.y || 0.5) / h;
        const d = Math.hypot(dx, dy);
        if (d >= 1) continue;
        const push = (1 - d) / d / 2;
        a.x -= dx * push * w; a.y -= dy * push * h;
        b.x += dx * push * w; b.y += dy * push * h;
      }
      const dx = a.x - keepClear[0];
      const dy = a.y - keepClear[1] - 8;
      const d = Math.hypot(dx, dy) || 1;
      const clear = compact ? 66 : 94;
      if (d < clear) {
        a.x = keepClear[0] + (dx / d) * clear;
        a.y = keepClear[1] + 8 + (dy / d) * clear;
      }
    }
  }
  return Object.fromEntries(all.map((n) => [n.id, [n.x - n.at[0], n.y - n.at[1]] as XY]));
}

interface Props {
  view: View;
  t: number | null;
  shown: Shown;
  selection: Selection | null;
  onSelect: (s: Selection) => void;
}

export function Constellation({ view, t, shown, selection, onSelect }: Props) {
  const compact = view.width < 760;
  const put = (p: Point) => onScreen(view, p);
  const palamas = palamasAt(t);
  const heldBy = (c: Council) => shown.councils.has(c.id) && (t === null || c.time.from <= t);
  const council = selection?.type === "council" ? councils.find((c) => c.id === selection.id) : undefined;
  const focus = selection?.type === "person" ? selection.id : undefined;

  /* Who is on the map now. */
  const cast = !shown.people ? [] : people.flatMap((p) => {
    const mine = p.links.filter((l) => shown.kinds.has(l.kind));
    const stay = p.id === PALAMAS ? p.home : stayAt(p, t);
    return stay && (p.id === PALAMAS || mine.length) ? [{ p, at: stay.place as Point }] : [];
  });
  const others = cast.filter((c) => c.p.id !== PALAMAS);

  /* The fan is worked out again when the zoom settles or the company changes, not on every frame. */
  const [scale, setScale] = useState(view.k);
  useEffect(() => {
    const wait = setTimeout(() => setScale(view.k), 140);
    return () => clearTimeout(wait);
  }, [view.k]);
  const key = others.map((o) => `${o.p.id}@${o.at.lon}`).join();
  const room = berth(t).place;
  const goal = useMemo(() => {
    const still: View = { ...view, k: scale, left: 0, top: 0 };
    const clear = onScreen(still, room as Point);
    return spread(others.map((o) => ({ id: o.p.id, at: onScreen(still, o.at) })), clear, compact);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, scale, compact, room]);
  const offsets = useGlide(goal);

  const seat = new Map<string, XY>(others.map(({ p, at }) => {
    const [x, y] = put(at);
    const [dx, dy] = offsets[p.id] ?? goal[p.id] ?? [0, 0];
    return [p.id, [x + dx, y + dy]];
  }));
  if (cast.length > others.length) seat.set(PALAMAS, put(palamas));

  const ties = links.filter((l) => shown.kinds.has(l.kind) && isOn(l.time, t) && seat.has(l.from) && seat.has(l.to));
  const near = new Set(ties.filter((l) => l.from === focus || l.to === focus).flatMap((l) => [l.from, l.to]));
  /* A council has the map to itself; the people come back when it is closed. */
  const quiet = !!council;

  /* Dots for the sees, larger where more councils were signed. */
  const dots = sees.flatMap((s) => {
    const entries = s.entries.filter((e) => heldBy(e.council));
    if (!entries.length) return [];
    const [x, y] = put(s);
    if (x < -40 || y < -40 || x > view.width + 40 || y > view.height + 40) return [];
    const here = new Set(entries.map((e) => e.council.id)).size;
    const opposed = entries.some((e) => (!council || e.council === council) && e.signer.sign === "opposed");
    const later = !!council && entries.filter((e) => e.council === council).every((e) => e.signer.sign === "later");
    const lit = council ? entries.some((e) => e.council === council) : true;
    return [{ s, x, y, r: 3 + Math.min(here, 4) * 0.9, opposed, later, lit, picked: selection?.type === "see" && selection.id === s.id }];
  });

  /* Names of towns, where there is room for them. */
  const taken: [number, number, number, number][] = (quiet ? [] : [...seat].filter(([id]) => !focus || id === focus || id === PALAMAS || near.has(id))).map(([id, [x, y]]) => (id === PALAMAS ? [x - 52, y - 36, x + 52, y + 56] : [x - 44, y - 24, x + 44, y + 40]));
  const free = (b: [number, number, number, number]) => !taken.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  const names = [...dots].sort((a, b) => Number(b.picked) - Number(a.picked) || Number(b.lit) - Number(a.lit) || b.r - a.r).flatMap((d) => {
    const w = d.s.name.length * 6.6 + 6;
    for (const side of [1, -1]) {
      const x0 = side > 0 ? d.x + d.r + 4 : d.x - d.r - 4 - w;
      const b: [number, number, number, number] = [x0, d.y - 8, x0 + w, d.y + 8];
      if (!free(b)) continue;
      taken.push(b);
      return [{ ...d, side }];
    }
    return [];
  });

  /* The journey so far, one curve per move. */
  const legs = !shown.journey ? [] : route.slice(1).flatMap((next, i) => {
    const from = route[i]!;
    if (from.place === next.place || (t !== null && t < from.time.to)) return [];
    const going = t !== null && t < next.time.from;
    return [{ id: next.claim.id, a: put(from.place as Point), b: going ? seat.get(PALAMAS) ?? put(palamas) : put(next.place as Point), bend: going ? 0.05 : 0.16, uncertain: next.claim.assessment !== "attested" }];
  });
  const stops = !shown.journey ? [] : [...new Map(route.filter((s) => t === null || s.time.from <= t).map((s) => [s.place.id, s.place])).values()];

  return (
    <>
      <svg width={view.width} height={view.height}>
        <defs>
          <radialGradient id="glow"><stop offset="0" stopColor="var(--gold)" stopOpacity="0.55" /><stop offset="1" stopColor="var(--gold)" stopOpacity="0" /></radialGradient>
          <radialGradient id="glow-red"><stop offset="0" stopColor="var(--opponent)" stopOpacity="0.5" /><stop offset="1" stopColor="var(--opponent)" stopOpacity="0" /></radialGradient>
        </defs>
        <g className="map-names">
          {[...config.mapNames, { text: "Sea of Marmara", at: [28.1, 40.72], sea: true }].map((n) => {
            const [x, y] = put({ lon: n.at[0]!, lat: n.at[1]! });
            return <text key={n.text} x={x} y={y} className={n.sea ? "sea" : undefined}>{n.text}</text>;
          })}
        </g>
        {council && (
          <g className={`rays ${council.side}`}>
            {dots.filter((d) => d.lit).map((d) => <path key={d.s.id} className={d.later ? "later" : undefined} pathLength={1} d={curve([d.x, d.y], put(council.place as Point), 0.12)} />)}
          </g>
        )}
        <g className={quiet || (focus && focus !== PALAMAS) ? "journey quiet" : "journey"}>
          {legs.map((l) => <path key={l.id} className={l.uncertain ? "uncertain" : undefined} d={curve(l.a, l.b, l.bend)} />)}
          {stops.map((p) => { const [x, y] = put(p as Point); return <circle key={p.id} cx={x} cy={y} r={2.6} />; })}
        </g>
        <g className="dots">
          {dots.map((d) => (
            <g key={d.s.id} className={`dot${d.opposed ? " opposed" : ""}${d.lit ? "" : " dim"}${d.picked ? " picked" : ""}`} data-see={d.s.name} onClick={() => onSelect({ type: "see", id: d.s.id })}>
              <circle cx={d.x} cy={d.y} r={d.r * 3.6} fill={`url(#glow${d.opposed ? "-red" : ""})`} />
              {d.s.tier === "A" ? <circle className="core" cx={d.x} cy={d.y} r={d.r} />
                : <rect className={d.s.tier === "C" ? "core open" : "core"} x={d.x - d.r} y={d.y - d.r} width={d.r * 2} height={d.r * 2} transform={d.s.tier === "C" ? `rotate(45 ${d.x} ${d.y})` : undefined} />}
              <title>{d.s.name}</title>
            </g>
          ))}
          {names.map((d) => <text key={d.s.id} className={d.lit ? undefined : "dim"} x={d.x + d.side * (d.r + 5)} y={d.y + 4} textAnchor={d.side > 0 ? "start" : "end"}>{d.s.name}</text>)}
        </g>
        {!quiet && <g className="stems">
          {others.map(({ p, at }) => {
            const [x, y] = put(at);
            const [sx, sy] = seat.get(p.id)!;
            return <line key={p.id} className={p.id === focus ? "picked" : focus && focus !== PALAMAS && !near.has(p.id) ? "faint" : undefined} x1={x} y1={y} x2={sx} y2={sy} />;
          })}
        </g>}
        {!quiet && <g className="ties">
          {ties.map((l) => {
            const loud = !focus || l.from === focus || l.to === focus;
            return <path key={l.id} data-link={l.id} className={`${l.kind}${loud ? "" : " faint"}`} d={curve(seat.get(l.from)!, seat.get(l.to)!, l.from < l.to ? 0.14 : -0.14)} />;
          })}
        </g>}
        {councils.filter((c) => heldBy(c) && (c === council || (t !== null && t - c.time.from < 0.9))).map((c) => {
          const [x, y] = put(c.place as Point);
          return <circle key={c.id} className={`ripple ${c.side}`} cx={x} cy={y} r={34} />;
        })}
      </svg>
      {!quiet && others.map(({ p }) => {
        const [x, y] = seat.get(p.id)!;
        const faded = focus && focus !== p.id && !near.has(p.id);
        return (
          <button key={p.id} type="button" className={`face ${standing(p.id)}${faded ? " faded" : ""}`} aria-pressed={focus === p.id} style={{ transform: `translate(${x}px, ${y}px)` }} onClick={() => onSelect({ type: "person", id: p.id })}>
            <span aria-hidden="true">{monogram(p.id)}</span>
            <b>{shortName(p.id, p.name)}</b>
          </button>
        );
      })}
      {!quiet && seat.has(PALAMAS) && (
        <button type="button" className={`face self${palamas.moving ? " moving" : ""}`} aria-pressed={focus === PALAMAS} style={{ transform: `translate(${seat.get(PALAMAS)![0]}px, ${seat.get(PALAMAS)![1]}px)` }} onClick={() => onSelect({ type: "person", id: PALAMAS })}>
          <span><img src={portrait} alt="" draggable={false} /></span>
          <b>Gregory Palamas</b>
        </button>
      )}
    </>
  );
}

/* Moves each offset smoothly to its new place. */
function useGlide(goal: Record<string, XY>) {
  const [now, setNow] = useState(goal);
  const current = useRef(goal);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      current.current = goal;
      setNow(goal);
      return;
    }
    const start = current.current;
    const began = performance.now();
    let frame = 0;
    const step = (time: number) => {
      const f = Math.min(1, Math.max(0, (time - began) / 450));
      const e = 1 - (1 - f) ** 3;
      current.current = Object.fromEntries(Object.entries(goal).map(([id, [x, y]]) => {
        const from = start[id] ?? [0, 0];
        return [id, [from[0] + (x - from[0]) * e, from[1] + (y - from[1]) * e] as XY];
      }));
      setNow(current.current);
      if (f < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [goal]);
  return now;
}
