import { useEffect, useRef, useState, type MouseEvent } from "react";
import { councils, pageOf, type CouncilEntry } from "./site";

const FROM = 235;
const TO = 1890;
const share = (year: number) => (year - FROM) / (TO - FROM);
const CENTURIES = [300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800];

/* Councils close in time sit one above the other, so that every mark can be seen and pressed. */
function seat(width: number, gap: number) {
  const last: number[] = [];
  return councils.map((c) => {
    const x = share(c.year) * width;
    let row = last.findIndex((end) => x - end >= gap);
    if (row < 0) row = last.length;
    last[row] = x;
    return { c, row };
  });
}

interface Props { current: string; onPick?: (c: CouncilEntry) => void; lives?: { id: string; name: string; from: number; to: number; href: string }[] }

/* All the councils on one line of time. It leads to their pages, or tells the page which one was picked. */
export function CouncilStrip({ current, onPick, lives = [] }: Props) {
  const box = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(900);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(e!.contentRect.width));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  const small = width < 560;
  const seats = seat(width, small ? 11 : 15);
  const rows = Math.max(...seats.map((s) => s.row)) + 1;
  const step = small ? 12 : 15;
  /* On a phone the marks stand closer together than a finger is wide, so a tap goes to the nearest one. */
  const nearest = (e: MouseEvent<HTMLElement>) => {
    if (!small || !e.detail || (e.target as Element).closest(".life-bar")) return;
    const at = e.currentTarget.getBoundingClientRect();
    const [x, y] = [e.clientX - at.left, at.bottom - 24 - e.clientY];
    const far = (s: (typeof seats)[number]) => Math.hypot(share(s.c.year) * width - x, (s.row + 0.5) * step - y);
    const { c } = seats.reduce((a, b) => (far(b) < far(a) ? b : a));
    e.preventDefault();
    e.stopPropagation();
    if (onPick) onPick(c); else location.assign(pageOf(c.id));
  };
  return (
    <nav className="council-strip" onClickCapture={nearest} ref={box} aria-label="Councils in order of time" style={{ height: rows * step + 24 + (lives.length ? (small ? 42 : 24) : 0) }}>
      {lives.map((l, i) => (
        <a key={l.id} className={share(l.from) > 0.6 && small ? "life-bar ends" : "life-bar"} href={l.href} style={{ top: small && i % 2 === 0 ? 18 : 0, left: `${share(l.from) * 100}%`, width: `${share(l.to) * 100 - share(l.from) * 100}%` }}><span>{l.name}</span></a>
      ))}
      {seats.map(({ c, row }) => {
        const mark = { key: c.id, className: "council-mark", title: `${c.name}, ${c.year}`, "aria-label": `${c.name}, ${c.year}`, "aria-current": c.id === current ? ("true" as const) : undefined, style: { left: `${share(c.year) * 100}%`, bottom: 24 + row * step } };
        const { key, ...rest } = mark;
        return onPick ? <button key={key} type="button" {...rest} onClick={() => onPick(c)} /> : <a key={key} {...rest} href={pageOf(c.id)} />;
      })}
      <div className="strip-years" aria-hidden="true">
        {CENTURIES.filter((y) => !small || y % 300 === 0).map((y) => <span key={y} style={{ left: `${share(y) * 100}%` }}>{y}</span>)}
      </div>
    </nav>
  );
}
