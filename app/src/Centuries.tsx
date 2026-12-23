import navigation from "../data/navigation.json";
import type { Study } from "./atlas-data";
import { studies, useStudy } from "./studies";

const FROM = 240;
const TO = 1460;
const at = (year: number) => `${((year - FROM) / (TO - FROM)) * 100}%`;

/* The councils that have pages of their own on the atlas, by the year in their name. */
const councils = navigation.flatMap((g) => g.links.map((l) => ({ ...l, year: Number(/\((\d{3,4})/.exec(l.label)?.[1]) }))).filter((c) => c.year >= FROM && c.year <= TO);

/* The whole span of the atlas on one line. Each saint stands in their own time, and a click goes there. */
export function Centuries({ onStudy }: { onStudy: (s: Study) => void }) {
  const here = useStudy();
  return (
    <nav className="centuries" aria-label="Centuries">
      <div className="ages" aria-hidden="true">
        {[300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400].map((y) => <span key={y} style={{ left: at(y) }}>{y}</span>)}
        {councils.map((c) => <i key={c.page} title={c.label} style={{ left: at(c.year) }} />)}
      </div>
      {studies.map((s) => {
        const { first, last } = s.years;
        const late = first > (FROM + TO) / 2;
        return (
          <button key={s.id} type="button" aria-label={s.words.title} aria-current={s === here ? "true" : undefined} className={late ? "late" : undefined} style={late ? { right: `calc(100% - ${at(last)})` } : { left: at(first) }} onClick={() => s !== here && onStudy(s)}>
            <i aria-hidden="true" style={{ width: `calc(var(--span) * ${(last - first) / (TO - FROM)})` }} /><span className="full">{s.words.title}</span><span className="brief" aria-hidden="true">{s.words.name}</span>
          </button>
        );
      })}
    </nav>
  );
}
