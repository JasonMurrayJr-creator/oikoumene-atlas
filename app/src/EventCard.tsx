import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

/* Where the reader has put the card: 0 is against the left or upper edge of the space above the timeline, 1 against the right or lower one.
   Kept as a share, so the card stays on the screen when its text grows or the window shrinks. */
interface Place { x: number; y: number }
interface Kept { place: Place | null; small: boolean }

const share = (n: unknown) => typeof n === "number" && n >= 0 && n <= 1;
function recall(): Kept {
  try {
    const { place, small } = JSON.parse(localStorage.getItem("event-card") ?? "") as Kept;
    return { place: place && share(place.x) && share(place.y) ? { x: place.x, y: place.y } : null, small: small === true };
  } catch { return { place: null, small: false }; }
}
/* One card serves all the saints. It is also remembered here, for browsers that keep nothing. */
let kept = recall();

const STEP = 24;
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] };

/* The card that says where the saint is. It can be dragged about the map and made smaller, and is found that way on the next visit. */
export function EventCard({ children }: { children: ReactNode }) {
  const [{ place, small }, setState] = useState(kept);
  const [held, setHeld] = useState(false);
  const [bottom, setBottom] = useState(0);
  const area = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const grab = useRef<{ x: number; y: number; left: number; top: number; moving: boolean } | null>(null);

  const keep = (next: Partial<Kept>) => {
    kept = { ...kept, ...next };
    setState(kept);
    try { localStorage.setItem("event-card", JSON.stringify(kept)); } catch { /* Not kept, then. */ }
  };

  /* The card moves in the space above the timeline, whose height changes with what it shows. On a small phone that is too little, and it may stand over the timeline. */
  useLayoutEffect(() => {
    const line = area.current!.parentElement!.querySelector<HTMLElement>(".timeline")!;
    const measure = () => setBottom(line.offsetTop - area.current!.offsetTop < 260 ? 8 : area.current!.parentElement!.clientHeight - line.offsetTop + 8);
    const watch = new ResizeObserver(measure);
    watch.observe(line);
    watch.observe(area.current!.parentElement!);
    measure();
    return () => watch.disconnect();
  }, []);

  const corner = () => {
    const [a, c] = [area.current!.getBoundingClientRect(), card.current!.getBoundingClientRect()];
    return { left: c.left - a.left, top: c.top - a.top, wide: a.width - c.width, high: a.height - c.height };
  };
  const put = (left: number, top: number) => {
    const { wide, high } = corner();
    const part = (n: number, room: number) => (room > 0 ? Math.min(1, Math.max(0, n / room)) : 0);
    keep({ place: { x: part(left, wide), y: part(top, high) } });
  };

  const down = (e: PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary || (e.target as Element).closest("button:not(.grip)")) return;
    const { left, top } = corner();
    grab.current = { x: e.clientX, y: e.clientY, left, top, moving: false };
    card.current!.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const g = grab.current;
    if (!g) return;
    const [dx, dy] = [e.clientX - g.x, e.clientY - g.y];
    if (!g.moving && Math.hypot(dx, dy) < 4) return;
    g.moving = true;
    setHeld(true);
    put(g.left + dx, g.top + dy);
  };
  const drop = () => { grab.current = null; setHeld(false); };
  const nudge = (e: KeyboardEvent) => {
    const by = ARROWS[e.key];
    if (!by) return;
    e.preventDefault();
    const { left, top } = corner();
    put(left + by[0], top + by[1]);
  };

  const style: CSSProperties | undefined = place ? { left: `${place.x * 100}%`, top: `${place.y * 100}%`, right: "auto", translate: `${-place.x * 100}% ${-place.y * 100}%` } : undefined;
  return (
    <div className="card-area" ref={area} style={{ bottom }}>
      <div ref={card} className={`chapter${small ? " small" : ""}${place ? " moved" : ""}${held ? " held" : ""}`} style={style} onPointerDown={down} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onLostPointerCapture={drop}>
        <div className="tools">
          {place && <button type="button" aria-label="Put the card back" title="Put the card back" onClick={() => keep({ place: null })}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6.5h6.2a3.6 3.6 0 0 1 0 7.2H6M6 3.3 2.8 6.5 6 9.7" /></svg></button>}
          <button type="button" aria-label={small ? "Make the card larger" : "Make the card smaller"} title={small ? "Make the card larger" : "Make the card smaller"} onClick={() => keep({ small: !small })}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d={small ? "M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9" : "M9 3v4h4M9 7l4.5-4.5M7 13V9H3M7 9l-4.5 4.5"} /></svg></button>
          <button type="button" className="grip" aria-label="Move the card with the arrow keys" title="Drag the card to move it" onKeyDown={nudge}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">{[3, 8, 13].flatMap((y) => [5, 11].map((x) => <circle key={`${x} ${y}`} cx={x} cy={y} r="1.5" />))}</svg></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* The card's place among the faces on the map, once the reader has moved it or made it smaller. */
export function cardOnMap(): { left: number; right: number; top: number; bottom: number } | undefined {
  const card = document.querySelector(".chapter.moved, .chapter.small");
  if (!card) return undefined;
  const [c, m] = [card.getBoundingClientRect(), card.closest("main")!.getBoundingClientRect()];
  return { left: c.left - m.left, right: c.right - m.left, top: c.top - m.top, bottom: c.bottom - m.top };
}
