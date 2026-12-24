import { onList, TONES, type ActsModel, type ActsSee, type Moment, type Session, type Step, type Tone } from "./acts-model";

/* What goes with the acts beside the map: the two councils of 431, the nave at Chalcedon as I. 4 describes it, and the men on trial in 649.
   Every bishop keeps one dot, which moves when the acts say that he did. */

type XY = [number, number];
interface Dot { id: string; at: XY; tone: Tone; shown: boolean; ring?: Tone }
interface Props { acts: ActsModel; step: Step; shade: "dark" | "light" }

const byPlace = (a: ActsSee, b: ActsSee) => (a.diocese + a.province).localeCompare(b.diocese + b.province) || a.id.localeCompare(b.id);
const inRows = (x: number, y: number, columns: number, gap: number) => (i: number): XY => [x + (i % columns) * gap, y + Math.floor(i / columns) * gap];

function Dots({ dots, shade }: { dots: Dot[]; shade: "dark" | "light" }) {
  return <g className="seats">{dots.map((d) => <circle key={d.id} data-id={d.id} r="2.4" style={{ transform: `translate(${d.at[0]}px,${d.at[1]}px)`, opacity: d.shown ? 1 : 0, fill: TONES[d.tone][shade], stroke: d.ring && TONES[d.ring][shade], strokeWidth: d.ring ? 1.4 : 0 }} />)}</g>;
}

export function TwoCouncils({ acts, step: [si, bi], shade }: Props) {
  const session = acts.sessions[si]!;
  const moment = session.beats[bi]!;
  const now = { ...session.diag, ...moment.diag };
  const used = (side: "c" | "e") => [...new Set(acts.sessions.flatMap((s) => s.diag?.[side] ?? []))];
  const order = ["gold", "blue", "teal", "orange", "grey"];
  const seats = (side: "c" | "e", place: (i: number) => XY) => new Map(acts.sees.filter((s) => onList(s, used(side))).sort((a, b) => order.indexOf(acts.partyTone(a, true)) - order.indexOf(acts.partyTone(b, true)) || byPlace(a, b)).map((s, i) => [s.id, place(i)]));
  const c = seats("c", inRows(18, 46, 21, 7.4));
  const e = seats("e", inRows(200, 46, 20, 7.4));
  const dots = acts.sees.filter((s) => c.has(s.id) || e.has(s.id)).map((s): Dot => {
    const [inC, inE] = [onList(s, now.c) && c.has(s.id), onList(s, now.e) && e.has(s.id)];
    const withJohn = inE && (!inC || acts.partyTone(s, true) === "orange");
    return { id: s.id, at: (withJohn ? e.get(s.id) : c.get(s.id)) ?? e.get(s.id)!, shown: inC || inE, tone: acts.partyTone(s, (inC && !withJohn) || moment.map.bec === 1) };
  });
  const count = (left: boolean) => dots.filter((d) => d.shown && d.at[0] < 185 === left).length;
  const about = (list: string | null | undefined, left: boolean, before: string) => (list ? `${count(left)} bishops` : si === 0 ? before : "no list");
  const lists = ([[now.c, true, "Cyril's council"], [now.e, false, now.etitle ?? "The Easterners"]] as const).filter(([list]) => list).map(([list, left, name]) => `${name}: ${count(left)} in ${acts.guide.shortLists?.[list!] ?? list}.`);
  return (
    <figure className="diagram">
      <svg viewBox="0 0 360 146" role="img" aria-label="The bishops of the two councils, as dots">
        <rect x="8" y="8" width="168" height="130" rx="7" /><rect x="190" y="8" width="164" height="130" rx="7" />
        <text x="92" y="23" className="head">Cyril's council</text><text x="272" y="23" className="head">{now.etitle ?? "The Easterners"}</text>
        <text x="92" y="37">{about(now.c, true, "has not yet met")}</text><text x="272" y="37">{about(now.e, false, "John has not yet arrived")}</text>
        <Dots dots={dots} shade={shade} />
        {session.id === "D" && <text x="180" y="84" className="head">The council is dissolved</text>}
      </svg>
      <figcaption>{lists.map((l) => <span key={l}>{l}</span>)}Each dot is a bishop in the latest list of each council at this point. This is not a seating plan.</figcaption>
    </figure>
  );
}

const EUSEBIUS: XY = [180, 163];
const AFTER_START = ["dioscorus_centre", "theodoret_centre", "cross_284", "cross_298", "end_I"];

export function Nave({ acts, step, shade }: Props) {
  const session: Session = acts.sessions[step[0]]!;
  const moment: Moment = session.beats[step[1]]!;
  const mode = moment.nave ?? "plain";
  const first = session.id === "I";
  const crossed = acts.crossed(step);
  const everyone = acts.sees.filter((s) => s.lists.length > 0 && !s.absent_signed_by_metropolitan).sort(byPlace);
  const [left, right] = [everyone.filter((s) => s.side_at_session_I !== "R"), everyone.filter((s) => s.side_at_session_I === "R")];
  const [onLeft, onRight] = [inRows(242, 100, 16, 6.2), inRows(22, 100, 18, 6.2)];
  const crossers = ["X284", "X287", "X290", "X298"].flatMap((g) => acts.groups[g]!);
  const group = (when: string, g: string) => (mode === when ? acts.groups[g]! : []);
  const ringed = [...group("cross_298", "D291"), ...group("end_I", "FIVE"), ...group("objectors", "ILLPAL")];
  const committee = group("committee", "COMMITTEE");
  const egyptians = group("egyptians", "IV25");
  const seat = (s: ActsSee): XY =>
    s.id === "CHA-053" && first && AFTER_START.includes(mode) ? EUSEBIUS
    : committee.includes(s.id) ? inRows(304, 36, 7, 6.6)(committee.indexOf(s.id))
    : egyptians.includes(s.id) ? inRows(153, 175, 7, 9)(egyptians.indexOf(s.id))
    : crossed.has(s.id) ? onLeft(left.length + crossers.indexOf(s.id))
    : s.side_at_session_I === "R" ? onRight(right.indexOf(s)) : onLeft(left.indexOf(s));
  const dots = everyone.map((s): Dot => ({
    id: s.id, at: seat(s), shown: onList(s, moment.map.lit) || egyptians.includes(s.id),
    tone: egyptians.includes(s.id) ? "ember" : group("five_return", "FIVE").includes(s.id) ? "teal" : group("protest", "ROME").includes(s.id) ? "gold" : !first ? "cream" : crossed.has(s.id) ? "teal" : s.side_at_session_I === "R" ? "orange" : "blue",
    ring: ringed.includes(s.id) ? (mode === "end_I" ? "red" : "ember") : undefined,
  }));
  const theodoret = first && AFTER_START.slice(1).includes(mode);
  const person = (at: XY, tone: Tone, ring?: Tone) => <circle cx={at[0]} cy={at[1]} r="3.7" fill={TONES[tone][shade]} stroke={ring && TONES[ring][shade]} strokeWidth="1.5" />;
  return (
    <figure className="diagram">
      <svg viewBox="0 0 360 252" role="img" aria-label="Diagram of the nave of St Euphemia, with each bishop as a dot">
        <path className="wall" d="M12 64V246H348V64H232A52 44 0 0 0 128 64Z" />
        <text x="180" y="46">Sanctuary</text><line x1="118" x2="242" y1="70" y2="70" /><text x="248" y="60" className="start">rails</text>
        <rect x="116" y="74" width="128" height="16" rx="2" className="bench" opacity={mode === "trial" ? 0.4 : 1} />
        <text x="180" y="86">{mode === "trial" ? "no officials" : mode === "emperor" ? "emperor and officials" : "officials and senate"}</text>
        <g className="book" transform="translate(180 116)"><rect x="-5" y="-6" width="10" height="12" rx="1" /><path d="M0-3.5V3.5M-2.6-1H2.6" /></g><text x="180" y="134">gospel-book</text>
        <text x="62" y="86">officials' right</text><text x="298" y="86">officials' left</text>
        {mode === "committee" && <g><rect x="298" y="16" width="54" height="42" rx="3" className="bench" /><text x="325" y="29">oratory</text></g>}
        <Dots dots={dots} shade={shade} />
        {first && (mode === "sides" ? <>{person([140, 146], "orange")}<text x="147" y="150" className="start">Dioscorus</text></> : <>{person([180, 146], "orange", mode === "end_I" ? "red" : undefined)}<text x="173" y="150" className="end">Dioscorus</text><text x="173" y="167" className="end">Eusebius</text></>)}
        {theodoret && <>{person([180, 180], "violet")}<text x="173" y="184" className="end">Theodoret</text></>}
        {mode === "emperor" && <>{person([172, 97], "gold")}{person([188, 97], "gold")}<text x="180" y="160" className="head">Marcian and Pulcheria</text></>}
        {mode === "trial" && <text x="180" y="160" className="head">Paschasinus presides</text>}
        {!moment.map.lit && mode !== "egyptians" && <text x="180" y="205">No attendance list survives</text>}
      </svg>
      <figcaption>{acts.guide.seating?.[mode] || acts.guide.seating?.plain}</figcaption>
    </figure>
  );
}

export function OnTrial({ acts, step }: Props) {
  return (
    <table className="on-trial">
      <thead><tr><th scope="col">Name</th><th scope="col">At this step</th></tr></thead>
      <tbody>
        {acts.guide.accused!.map((a) => {
          const [stage, text] = acts.reached(a.condemned, step) ? ["condemned", "Condemned"] : acts.reached(a.read, step) ? ["read", "His own words read out"] : acts.reached(a.named, step) ? ["named", "Accused"] : ["none", "Not yet named"];
          return <tr key={a.name} data-stage={stage}><th scope="row">{a.name}</th><td>{text}</td></tr>;
        })}
      </tbody>
    </table>
  );
}
