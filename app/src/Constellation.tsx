import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { config } from "./council-data";
import { against, councils, institutions, isOn, links, PALAMAS, people, personById, route, sees, stayAt, placeOf, topicById, worksAt, type Kind, type Person, type Point, type Selection } from "./atlas-data";
import { onScreen, type View } from "./BaseMap";
import { presence, strength, type ByHand } from "./meetings";
import { isFresh, ring, standing } from "./standing";

export interface Shown { kinds: Set<Kind>; councils: ByHand; journey: boolean; letters: boolean; institutions: boolean }
type XY = [number, number];

const GREEK: Record<string, string> = {
  barlaam: "Βα", akindynos: "Ακ", kalekas: "Ιω", gregoras: "Γρ", "matthew-ephesus": "Μα", "joseph-ganos": "Ιωσ", dexios: "Δε", choumnaina: "Ευ", prochoros: "Πρ",
  "demetrios-kydones": "Δη", isidore: "Ισ", philotheos: "Φι", kallistos: "Κα", kantakouzenos: "Ιω", "andronikos-iii": "Αν", anna: "Αννα", "john-v": "Ιω", dusan: "Στ",
  metochites: "Θε", theoleptos: "Θε", nikodemos: "Νι", dorotheos: "Δω", makarios: "Μα", dishypatos: "Δα", kalothetos: "Ιωσ", "gregory-sinai": "Γρ", "neilos-kabasilas": "Νε", taronites: "Τα", "konstantinos-palamas": "Κων", kale: "Κα", "andronikos-ii": "Αν",
  apokaukos: "Αλ", "nicholas-kabasilas": "Νι", "theodosios-palamas": "Θεο", epicharis: "Επ", theodote: "Θεδ", hyakinthos: "Υα", lazaros: "Λα", "arsenios-tyre": "Αρ", lapithes: "Λα", ismail: "Ισμ", "gregory-drimys": "Γρ",
};
export const monogram = (id: string) => GREEK[id.replace("person:", "")] ?? "";

/* A short name for under the medallion. */
const SHORT: Record<string, string> = {
  "person:kalekas": "John Kalekas", "person:kantakouzenos": "Kantakouzenos", "person:gregory-palamas": "Gregory Palamas", "person:barlaam": "Barlaam", "person:akindynos": "Akindynos",
  "person:gregoras": "Gregoras", "person:dexios": "Dexios", "person:choumnaina": "Choumnaina", "person:isidore": "Isidore", "person:philotheos": "Philotheos", "person:metochites": "Metochites",
  "person:theoleptos": "Theoleptos", "person:nikodemos": "Nikodemos", "person:dorotheos": "Dorotheos", "person:makarios": "Makarios", "person:dishypatos": "David Dishypatos",
  "person:kalothetos": "Joseph Kalothetos", "person:anna": "Empress Anna", "person:john-v": "John V", "person:prochoros": "Prochoros", "person:konstantinos-palamas": "Konstantinos", "person:kale": "Kale", "person:demetrios-kydones": "Demetrios Kydones",
  "person:apokaukos": "Apokaukos", "person:theodosios-palamas": "Theodosios", "person:hyakinthos": "Hyakinthos", "person:lazaros": "Lazaros", "person:lapithes": "Lapithes",
};
export const shortName = (id: string, name: string) => SHORT[id] ?? name;

/* The stay he is at, or the one he is heading for. The others make room for him there. */
const berth = (t: number | null) => (t === null ? undefined : route.find((s) => t <= s.time.to)) ?? route.at(-1)!;

/* How far along the route Palamas is at a moment: 4 is his fifth stay, 4.5 is halfway to the sixth.
   He sets out slowly and arrives slowly. */
export function progressAt(t: number | null): number {
  if (t === null || t >= route.at(-1)!.time.from) return route.length - 1;
  const i = Math.max(0, route.findLastIndex((s) => s.time.from <= t));
  const f = (t - route[i]!.time.to) / (route[i + 1]!.time.from - route[i]!.time.to);
  return i + (f <= 0 ? 0 : ease(Math.min(1, f)));
}
const ease = (f: number) => (f < 0.5 ? 2 * f * f : 1 - 2 * (1 - f) ** 2);

/* The handle of a gentle curve between two points. */
const bend = ([x0, y0]: XY, [x1, y1]: XY, amount: number): XY => [(x0 + x1) / 2 - (y1 - y0) * amount, (y0 + y1) / 2 + (x1 - x0) * amount];
const curve = (a: XY, b: XY, amount: number) => {
  const c = bend(a, b, amount);
  return `M${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
};

/* The first part of that curve, and the point it has reached. */
const between = (a: XY, b: XY, f: number): XY => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
function part(a: XY, b: XY, amount: number, f: number): { d: string; end: XY } {
  const c = bend(a, b, amount);
  const c2 = between(a, c, f);
  const end = between(c2, between(c, b, f), f);
  return { end, d: `M${a.map((n) => n.toFixed(1)).join(" ")}Q${c2.map((n) => n.toFixed(1)).join(" ")} ${end.map((n) => n.toFixed(1)).join(" ")}` };
}
const ROAD_BEND = 0.16;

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
  const palamas = useTravel(progressAt(t), view, (p) => {
    const i = Math.min(Math.floor(p), route.length - 2);
    return part(put(route[i]!.place as Point), put(route[i + 1]!.place as Point), ROAD_BEND, p - i).end;
  });
  const council = selection?.type === "council" ? councils.find((c) => c.id === selection.id) : undefined;
  /* The council that is open is always on the map. */
  const force = new Map(councils.map((c) => [c, c === council ? 1 : strength(shown.councils, c, t)]));
  const topic = selection?.type === "institution" || selection?.type === "idea" ? topicById.get(selection.id) : undefined;
  const focus = selection?.type === "person" ? selection.id : topic?.id;

  /* Who is on the map now. */
  const cast = people.flatMap((p) => {
    const stay = p.id === PALAMAS ? p.home : stayAt(p, t);
    const stand = standing(p.id, t);
    /* A group that is switched off takes away the people who belong to it at this moment. */
    const kept = p.links.some((l) => shown.kinds.has(l.kind) && (!stand.link || l === stand.link || (l.from !== PALAMAS && l.to !== PALAMAS)));
    return stay && (p.id === PALAMAS || kept) ? [{ p, at: stay.place as Point, stand }] : [];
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
  const leaving = useLeaving(others.map((o) => ({ ...o, offset: offsets[o.p.id] ?? goal[o.p.id] ?? [0, 0] })));

  const seat = new Map<string, XY>(others.map(({ p, at }) => {
    const [x, y] = put(at);
    const [dx, dy] = offsets[p.id] ?? goal[p.id] ?? [0, 0];
    return [p.id, [x + dx, y + dy]];
  }));
  if (cast.length > others.length) seat.set(PALAMAS, palamas.at);

  /* One line for each kind of link between two people, however many stretches of time it had. */
  const ties = links.filter((l) => shown.kinds.has(l.kind) && isOn(l.time, t) && seat.has(l.from) && seat.has(l.to))
    .filter((l, i, all) => all.findIndex((o) => o.from === l.from && o.to === l.to && o.kind === l.kind) === i);
  const near = new Set(ties.filter((l) => l.from === focus || l.to === focus).flatMap((l) => [l.from, l.to]));
  /* An idea or an institution brings its own people forward. */
  const sides = new Map((topic?.ties ?? []).filter((x) => isOn(x.time, t)).map((x) => [x.person, against(x) ? "con" : "pro"]));
  for (const id of sides.keys()) near.add(id);
  /* A council has the map to itself; the people come back when it is closed. */
  const quiet = !!council;

  /* The letters of this moment, from Palamas to whoever was to read them. Letters within one city have no line. */
  const post = t === null || quiet || !shown.letters ? [] : worksAt(t).flatMap((w) => {
    const seated = w.person ? seat.get(w.person) : undefined;
    const b = seated ?? (w.place ? put(placeOf(w.place) as Point) : undefined);
    if (w.kind !== "letter" || !b) return [];
    const a = w.sentFrom ? put(placeOf(w.sentFrom) as Point) : palamas.at;
    const far = Math.hypot(a[0] - b[0], a[1] - b[1]);
    /* A letter to a neighbour rises in a high arc, clear of the faces and names between them. */
    const path = curve(a, b, far < 200 ? (b[0] < a[0] ? 1 : -1) * Math.min(90 / far, 0.9) : -0.2);
    return far < (compact ? 16 : 60) ? [] : [{ w, b, path, seated: !!seated, brief: w.time.to - w.time.from < 0.5 }];
  });
  const readersNow = new Map(post.filter((l) => l.seated).map((l) => [l.w.person, l.w.id]));

  /* Dots for the sees, larger where more councils were signed. */
  const dots = sees.flatMap((s) => {
    const picked = selection?.type === "see" && selection.id === s.id;
    const present = s.entries.filter((e) => force.get(e.council)! > 0);
    /* A see that is open keeps its dot between councils. */
    const entries = present.length || !picked ? present : s.entries;
    if (!entries.length) return [];
    const opacity = picked ? 1 : Math.max(...entries.map((e) => force.get(e.council)!));
    const [x, y] = put(s);
    if (x < -40 || y < -40 || x > view.width + 40 || y > view.height + 40) return [];
    const here = new Set(entries.map((e) => e.council.id)).size;
    const opposed = entries.some((e) => (!council || e.council === council) && e.signer.sign === "opposed");
    const later = !!council && entries.filter((e) => e.council === council).every((e) => e.signer.sign === "later");
    const lit = council ? entries.some((e) => e.council === council) : true;
    return [{ s, x, y, r: 3 + Math.min(here, 4) * 0.9, opposed, later, lit, picked, opacity: lit && opacity < 1 ? opacity : undefined }];
  });

  /* Names of towns, where there is room for them. */
  const taken: [number, number, number, number][] = (quiet ? [] : [...seat].filter(([id]) => !focus || id === focus || id === PALAMAS || near.has(id))).map(([id, [x, y]]) => (id === PALAMAS ? [x - 52, y - 36, x + 52, y + 56] : [x - 44, y - 24, x + 44, y + 40]));
  const free = (b: [number, number, number, number]) => !taken.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  const readers = compact ? [] : post.flatMap(({ w, b, seated }) => {
    const text = w.name.replace(/^Letter to /, "to ");
    const half = text.length * 3.4 + 3;
    if (seated) return [];
    for (const y of [b[1] + 18, b[1] - 10]) {
      const box: [number, number, number, number] = [b[0] - half, y - 12, b[0] + half, y + 4];
      if (!free(box)) continue;
      taken.push(box);
      return [{ id: w.id, text, x: b[0], y }];
    }
    return [];
  });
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

  /* Institutions stand beside their place, where there is room. The one that is open is always shown. */
  const spots: XY[] = [];
  const houses = (!shown.institutions || quiet ? institutions.filter((i) => i === topic) : [...institutions].sort((a, b) => Number(b === topic) - Number(a === topic))).flatMap((i) => {
    const [x, y] = put(i.place as Point);
    if (x < 0 || y < 0 || x > view.width || y > view.height) return [];
    if (i !== topic && t !== null && i.since && t < i.since) return [];
    const beside: XY[] = [[0, -17], [18, 0], [-18, 0], [0, 19], [17, -16], [-17, -16], ...(i === topic ? [[0, -62], [66, 0], [-66, 0]] as XY[] : [])];
    const at = beside.map(([dx, dy]): XY => [x + dx, y + dy])
      .find(([hx, hy]) => !spots.some(([ox, oy]) => Math.hypot(hx - ox, hy - oy) < 24) && free([hx - 9, hy - 13, hx + 9, hy + 8])) ?? (i === topic ? [x, y - 17] as XY : undefined);
    if (!at) return [];
    spots.push(at);
    taken.push([at[0] - 9, at[1] - 13, at[0] + 9, at[1] + 8]);
    const half = i.short.length * 3.5 + 4;
    const label = [at[1] - 17, at[1] + 22].find((ly) => i === topic || (view.k > 512 * 2 ** 8 && free([at[0] - half, ly - 12, at[0] + half, ly + 4])));
    if (label) taken.push([at[0] - half, label - 12, at[0] + half, label + 4]);
    return [{ i, at, label }];
  });
  const open = houses.find((h) => h.i === topic);

  /* The journey so far, one curve per move. The curve he is on draws itself behind him. */
  const legs = !shown.journey ? [] : route.slice(1).flatMap((next, i) => {
    const from = route[i]!;
    const done = Math.min(1, palamas.progress - i);
    if (from.place === next.place || done <= 0) return [];
    return [{ id: next.claim.id, d: part(put(from.place as Point), put(next.place as Point), ROAD_BEND, done).d, uncertain: next.claim.assessment !== "attested", now: palamas.moving && done < 1 }];
  });
  const stops = !shown.journey ? [] : [...new Map(route.slice(0, Math.floor(palamas.progress + 0.001) + 1).map((s) => [s.place.id, s.place])).values()];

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
        <g className={quiet || topic || (focus && focus !== PALAMAS) ? "journey quiet" : "journey"}>
          {legs.map((l) => <path key={l.id} className={l.now ? "now" : l.uncertain ? "uncertain" : undefined} d={l.d} />)}
          {stops.map((p) => { const [x, y] = put(p as Point); return <circle key={p.id} cx={x} cy={y} r={2.6} />; })}
        </g>
        <g className="dots">
          {dots.map((d) => (
            <g key={d.s.id} className={`dot${d.opposed ? " opposed" : ""}${d.lit ? "" : " dim"}${d.picked ? " picked" : ""}`} data-see={d.s.name} opacity={d.opacity} onClick={() => onSelect({ type: "see", id: d.s.id })}>
              <circle cx={d.x} cy={d.y} r={d.r * 3.6} fill={`url(#glow${d.opposed ? "-red" : ""})`} />
              {d.s.tier === "A" ? <circle className="core" cx={d.x} cy={d.y} r={d.r} />
                : <rect className={d.s.tier === "C" ? "core open" : "core"} x={d.x - d.r} y={d.y - d.r} width={d.r * 2} height={d.r * 2} transform={d.s.tier === "C" ? `rotate(45 ${d.x} ${d.y})` : undefined} />}
              <title>{d.s.name}</title>
            </g>
          ))}
          {names.map((d) => <text key={d.s.id} className={d.lit ? undefined : "dim"} opacity={d.opacity} x={d.x + d.side * (d.r + 5)} y={d.y + 4} textAnchor={d.side > 0 ? "start" : "end"}>{d.s.name}</text>)}
        </g>
        {!quiet && <g className="stems">
          {others.map(({ p, at }) => {
            const [x, y] = put(at);
            const [sx, sy] = seat.get(p.id)!;
            return <line key={p.id} className={p.id === focus ? "picked" : focus && focus !== PALAMAS && !near.has(p.id) ? "faint" : undefined} x1={x} y1={y} x2={sx} y2={sy} />;
          })}
        </g>}
        {!quiet && <g className="ties">
          {ties.map((l, i) => {
            /* Two people can have more than one link over all the years. Each gets its own curve. */
            const bow = 0.14 + 0.07 * ties.slice(0, i).filter((o) => o.from === l.from && o.to === l.to).length;
            const loud = topic ? near.has(l.from) && near.has(l.to) : !focus || l.from === focus || l.to === focus;
            return <path key={l.id} data-link={l.id} className={`${l.kind}${loud ? "" : " faint"}`} d={curve(seat.get(l.from)!, seat.get(l.to)!, l.from < l.to ? bow : -bow)} />;
          })}
        </g>}
        {open && !quiet && <g className="bonds">{[...sides.keys()].filter((id) => seat.has(id)).map((id) => <path key={id} d={curve(open.at, seat.get(id)!, 0.1)} />)}</g>}
        <g className="houses">
          {houses.map(({ i, at, label }) => (
            <g key={i.id} data-institution={i.id} className={`house${i === topic ? " picked" : ""}`} onClick={() => onSelect({ type: "institution", id: i.id })}>
              <circle cx={at[0]} cy={at[1] - 2} r={13} />
              <path className="body" transform={`translate(${at[0]} ${at[1]})`} d="M-7 6V-.5H-4.5V-2.5A4.5 4.5 0 0 1 4.5-2.5V-.5H7V6Z" />
              <path transform={`translate(${at[0]} ${at[1]})`} d="M0-7V-12M-2-10H2" />
              {label && <text x={at[0]} y={label}>{i.short}</text>}
              <title>{i.name}</title>
            </g>
          ))}
        </g>
        <g className="post">
          {post.map(({ w, b, seated, path }) => (
            <g key={w.id} data-letter={w.id}>
              <path d={path} />
              {!seated && <circle cx={b[0]} cy={b[1]} r={3.4} />}
            </g>
          ))}
        </g>
        {readers.map((r) => <text key={r.id} className="reader" x={r.x} y={r.y}>{r.text}</text>)}
        {councils.filter((c) => force.get(c)! > 0).map((c) => {
          const [x, y] = put(c.place as Point);
          /* One that is switched on away from its date stands still. */
          const now = c === council || presence(c, t) > 0;
          return <g key={c.id} opacity={force.get(c)} data-council={c.id}><circle className={`${now ? "ripple" : "ripple still"} ${c.side}`} cx={x} cy={y} r={now ? 34 : 13} /></g>;
        })}
      </svg>
      {!quiet && leaving.map(({ p, at, offset, stand }) => {
        const [x, y] = put(at);
        return (
          <div key={`${p.id}-leaving`} aria-hidden="true" className={`face leaving ${ring(stand)}${p.portrait ? " pictured" : ""}`} style={{ transform: `translate(${x + offset[0]}px, ${y + offset[1]}px)` }}>
            <span>{p.portrait ? <img src={p.portrait.face} alt="" draggable={false} /> : monogram(p.id)}</span>
            <b>{shortName(p.id, p.name)}</b>
          </div>
        );
      })}
      {!quiet && others.map(({ p, stand }) => {
        const fresh = isFresh(stand, t);
        const [x, y] = seat.get(p.id)!;
        const faded = focus && focus !== p.id && !near.has(p.id);
        return (
          <button key={p.id} type="button" className={`face ${ring(stand)}${fresh ? " fresh" : ""}${readersNow.has(p.id) ? " reading" : ""}${p.portrait ? " pictured" : ""}${faded ? " faded" : ""}${topic?.kind === "idea" && sides.has(p.id) ? ` ${sides.get(p.id)}` : ""}`} aria-pressed={focus === p.id} style={{ transform: `translate(${x}px, ${y}px)` }} onClick={() => onSelect({ type: "person", id: p.id })}>
            <span key={readersNow.get(p.id)} aria-hidden="true">{p.portrait ? <img src={p.portrait.face} alt="" draggable={false} /> : monogram(p.id)}</span>
            <b>{shortName(p.id, p.name)}</b>
            {fresh && stand.turned && !faded && <small>{stand.text}</small>}
          </button>
        );
      })}
      {!quiet && seat.has(PALAMAS) && (
        <button type="button" className={`face self${palamas.moving ? " moving" : ""}`} aria-pressed={focus === PALAMAS} style={{ transform: `translate(${seat.get(PALAMAS)![0]}px, ${seat.get(PALAMAS)![1]}px)` }} onClick={() => onSelect({ type: "person", id: PALAMAS })}>
          <span><img src={personById.get(PALAMAS)!.portrait!.face} alt="" draggable={false} /></span>
          <b>Gregory Palamas</b>
        </button>
      )}
      {/* The letters themselves pass over the faces, so that they are seen to leave and to arrive. */}
      <svg className="mail" width={view.width} height={view.height} aria-hidden="true">
        {post.map(({ w, path, brief }, i) => (
          <g key={w.id} className={brief ? "envelope brief" : "envelope"} style={{ offsetPath: `path("${path}")`, animationDelay: brief ? undefined : `${-i * 0.7}s` }}><rect x={-10} y={-7} width={20} height={14} rx={1.5} /><path d="M-9.5 -6L0 1.5L9.5 -6" /></g>
        ))}
      </svg>
    </>
  );
}

/* Where Palamas is drawn. In playback he keeps to the moment. When the moment jumps, he still travels:
   along his route if the place is a few stays away, straight across if it is farther. */
const NEAR = 4;
interface Trip { from: number; spot: XY; share: number; direct: boolean }
function useTravel(goal: number, view: View, along: (progress: number) => XY): { at: XY; progress: number; moving: boolean } {
  const [trip, setTrip] = useState<Trip | null>(null);
  /* Where he was last drawn. The spot is kept apart from the view, so the map can move under him. */
  const drawn = useRef<{ progress: number; spot: XY; direct: boolean } | null>(null);
  const last = useRef(goal);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  useLayoutEffect(() => {
    /* Half a stay between two frames is more than any playback speed covers. */
    const jumped = Math.abs(goal - last.current) > 0.5;
    last.current = goal;
    if (!jumped || !drawn.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const { progress: from, spot, direct: astray } = drawn.current;
    const legs = Math.abs(goal - from);
    const direct = astray || legs > NEAR;
    const length = direct ? 2400 : 1000 + legs * 700;
    const began = performance.now();
    const step = (time: number) => {
      const share = Math.min(1, Math.max(0, (time - began) / length));
      setTrip(share < 1 ? { from, spot, direct, share: ease(share) } : null);
      if (share < 1) frame.current = requestAnimationFrame(step);
    };
    cancelAnimationFrame(frame.current);
    step(began);
  }, [goal]);

  const progress = trip && !trip.direct ? trip.from + (goal - trip.from) * trip.share : goal;
  const at = trip?.direct ? between([trip.spot[0] * view.k + view.left, trip.spot[1] * view.k + view.top], along(goal), trip.share) : along(progress);
  /* Runs after the effect above, which needs the place he had before this moment. */
  useLayoutEffect(() => {
    drawn.current = { progress, spot: [(at[0] - view.left) / view.k, (at[1] - view.top) / view.k], direct: !!trip?.direct };
  });
  const leg = Math.floor(progress);
  return { progress, at, moving: !trip?.direct && progress !== leg && route[leg]!.place !== route[leg + 1]!.place };
}

/* Moves each offset smoothly to its new place. */
interface Placed { p: Person; at: Point; stand: ReturnType<typeof standing>; offset: XY }
/* Those who have just left the map, kept where they stood until they have faded. */
function useLeaving(present: Placed[]): Placed[] {
  const [gone, setGone] = useState<Placed[]>([]);
  const last = useRef(present);
  const ids = present.map((o) => o.p.id).join();
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const left = last.current.filter((o) => !ids.split(",").includes(o.p.id));
    setGone(left);
    const wait = setTimeout(() => setGone([]), 900);
    return () => clearTimeout(wait);
  }, [ids]);
  /* After the comparison above, so that it still sees who was here before. */
  useEffect(() => { last.current = present; });
  return gone;
}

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
