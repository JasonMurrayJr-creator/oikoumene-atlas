import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./fonts";
import "./style.css";
import { CouncilMap } from "./CouncilMap";
import { byId, colorings, config, groupOf, isPlaced, isRinged, partyColoring, personOf, records, roleOf, search, shortLabel, type Bounds, type CouncilRecord, type PlacedRecord } from "./council-data";
import { SiteBar } from "./SiteBar";

const around = (r: PlacedRecord): Bounds => [r.location.lon - 3.2, r.location.lat - 2.2, r.location.lon + 3.2, r.location.lat + 2.2];
const narrow = () => matchMedia("(max-width: 720px)").matches;
const fromAddress = () => byId.get(location.hash.slice(1))?.id;

function Page() {
  const [coloringId, setColoring] = useState("region");
  const [region, setRegion] = useState("");
  const [quick, setQuick] = useState("");
  const [selected, setSelected] = useState(fromAddress() ?? config.initialRecord);
  const [nearby, setNearby] = useState<string[]>([]);
  const [showLabels, setLabels] = useState(true);
  const [showRings, setRings] = useState(true);
  const [asList, setAsList] = useState(false);
  const [view, setView] = useState<{ bounds: Bounds }>(() => {
    const linked = fromAddress();
    const record = linked && byId.get(linked);
    return { bounds: record && isPlaced(record) ? around(record) : (config.views[0]!.bounds as Bounds) };
  });
  const dossier = useRef<HTMLElement>(null);
  const stage = useRef<HTMLElement>(null);

  const coloring = colorings.find((c) => c.id === coloringId)!;
  const colorOf = useCallback((r: CouncilRecord) => groupOf(r, coloring).color, [coloring]);
  const visible = useMemo(() => {
    const roles = config.quickFilters.find((f) => f.id === quick)?.roles;
    return records.filter((r) => (!region || r.see.region === region) && (!roles || roles.includes(roleOf(r))));
  }, [region, quick]);

  const select = useCallback((id: string, near: string[] = []) => {
    setSelected(id);
    setNearby(near.length > 1 ? near : []);
    history.replaceState(null, "", `#${id}`);
    dossier.current?.scrollTo(0, 0);
  }, []);

  const goTo = useCallback((r: CouncilRecord) => {
    setRegion("");
    setQuick("");
    select(r.id);
    if (isPlaced(r)) setView({ bounds: around(r) });
    if (narrow()) stage.current?.scrollIntoView();
  }, [select]);

  /* On a phone the map is below the controls, so a link to one record starts at the map. */
  useEffect(() => {
    if (fromAddress() && narrow()) stage.current?.scrollIntoView();
  }, []);

  useEffect(() => {
    const follow = () => {
      const id = fromAddress();
      if (id) goTo(byId.get(id)!);
    };
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, [goTo]);

  const regions = colorings[0]!.groups;
  const off = visible.filter((r) => !isPlaced(r)).length;
  return (
    <div className="council-page">
      <SiteBar page="councils" />
      <main>
        <section className="controls" aria-label="Map controls">
          <h1>{config.title} <span>{config.years}</span></h1>
          <p className="received">Received by the {config.receivedBy.join(", ")}</p>
          <Search onPick={goTo} />
          <div className="quick" role="group" aria-label="Show">
            {[{ id: "", label: "All records", count: records.length }, ...config.quickFilters.map((f) => ({ ...f, count: records.filter((r) => f.roles.includes(roleOf(r))).length }))].map((f) => (
              <button key={f.id} type="button" aria-pressed={quick === f.id} onClick={() => setQuick(f.id)}>
                {f.label} <span>{f.count}</span>
              </button>
            ))}
          </div>
          <label className="field">
            Region
            <select id="region" value={region} onChange={(e) => setRegion(e.target.value)}>
              <option value="">All regions</option>
              {regions.map((g) => <option key={g.id} value={g.value}>{g.label}</option>)}
            </select>
          </label>
          <label className="field">
            Colour by
            <select id="coloring" value={coloringId} onChange={(e) => setColoring(e.target.value)}>
              {colorings.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
          <ul className="legend">
            {coloring.groups.map((g) => {
              const all = records.filter((r) => groupOf(r, coloring).id === g.id).length;
              return <li key={g.id}><i style={{ background: g.color }} />{g.label}<span>{all}</span></li>;
            })}
          </ul>
          {coloring.note && <p className="note">{coloring.note}</p>}
          <details className="basis">
            <summary>Where this list comes from</summary>
            <p>{config.basis} Places follow Pleiades and the Barrington Atlas (WGS 84).</p>
          </details>
        </section>

        <section className="stage" ref={stage} aria-label="Map and list">
          <div className="stage-bar">
            <div role="group" aria-label="View">
              {config.views.map((v) => <button key={v.id} type="button" onClick={() => { setAsList(false); setView({ bounds: v.bounds as Bounds }); }}>{v.label}</button>)}
            </div>
            <div className="toggles">
              <label><input id="labels" type="checkbox" checked={showLabels} onChange={(e) => setLabels(e.target.checked)} /> Names</label>
              <label><input id="rings" type="checkbox" checked={showRings} onChange={(e) => setRings(e.target.checked)} /> {config.ring.label}</label>
              <button type="button" aria-pressed={asList} onClick={() => setAsList(!asList)}>{asList ? "Show map" : "Show as list"}</button>
            </div>
          </div>
          {asList ? (
            <RecordList rows={visible} selected={selected} onPick={(id) => select(id)} />
          ) : (
            <>
              <CouncilMap records={visible} colorOf={colorOf} selected={selected} showLabels={showLabels} showRings={showRings} view={view} onSelect={select} />
              <p className="shapes"><span>● firm location</span><span>■ probable</span><span>◇ regional only</span><span>★ meeting place</span></p>
            </>
          )}
          <p className="count" aria-live="polite">Showing {visible.length} of {records.length} records{off ? `, ${off} of them not on the map because the see is uncertain` : ""}</p>
          <button type="button" className="to-record" onClick={() => dossier.current?.scrollIntoView()}>Read about {byId.get(selected)!.see.name}</button>
        </section>

        <aside className="dossier" ref={dossier} aria-label="Selected record">
          <Dossier record={byId.get(selected)!} nearby={nearby} onPick={(id) => select(id, nearby)} onZoom={(r) => { setAsList(false); setView({ bounds: around(r) }); }} />
        </aside>
      </main>
    </div>
  );
}

function Search({ onPick }: { onPick: (r: CouncilRecord) => void }) {
  const [query, setQuery] = useState("");
  const hits = search(query).slice(0, 14);
  const pick = (r: CouncilRecord) => { setQuery(""); onPick(r); };
  return (
    <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); if (hits[0]) pick(hits[0]); }} onKeyDown={(e) => e.key === "Escape" && setQuery("")}>
      <input id="search" type="search" aria-label="Search bishops, sees and modern places" placeholder="Search bishops, sees, places" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
      {query.trim() && (
        <ul>
          {hits.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => pick(r)}><b>{r.see.name}</b><span>{[r.person.name, r.location.modern_locality].filter(Boolean).join(", ")}</span></button>
            </li>
          ))}
          {!hits.length && <li className="none">No record matches "{query.trim()}".</li>}
        </ul>
      )}
    </form>
  );
}

function RecordList({ rows, selected, onPick }: { rows: CouncilRecord[]; selected: string; onPick: (id: string) => void }) {
  return (
    <div className="list">
      <table>
        <thead><tr><th>See</th><th>Bishop</th><th>Role</th><th>Region</th><th>Tier</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} aria-selected={r.id === selected}>
              <td><button type="button" onClick={() => onPick(r.id)}>{r.see.name}</button></td>
              <td>{r.person.name}</td><td>{r.council_role}</td><td>{r.see.region}</td><td>{isPlaced(r) ? r.location.tier : "None"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Dossier({ record: r, nearby, onPick, onZoom }: { record: CouncilRecord; nearby: string[]; onPick: (id: string) => void; onZoom: (r: PlacedRecord) => void }) {
  const { location: at, stance } = r;
  const party = groupOf(r, partyColoring);
  const basis = (stance.basis ?? "").replace(/^(Documented|Group-level|Probable): (.)/, (_, __, c: string) => c.toUpperCase());
  return (
    <article>
      {nearby.length > 1 && (
        <div className="nearby">
          <p>{nearby.length} records close together here</p>
          {nearby.map((id) => <button key={id} type="button" aria-pressed={id === r.id} onClick={() => onPick(id)}>{shortLabel(byId.get(id)!)}</button>)}
        </div>
      )}
      <header>
        <h2>{r.see.name}</h2>
        <p>{[at.modern_locality, at.modern_country].filter(Boolean).join(", ")}</p>
        {isPlaced(r) ? <button type="button" onClick={() => onZoom(r)}>Zoom here</button> : <p>Not on the map</p>}
      </header>
      <section className="bishop">
        <h3>{r.person.name}</h3>
        {r.person.name_original && <p lang="el">{r.person.name_original}</p>}
        <p>{r.rank}. {r.council_role}.</p>
        {isRinged(r) && <p className="ringed">{config.ring.badge}</p>}
        {personOf(r) === "person:gregory-palamas" && <p><a href="./palamas-death-date.html">When did he die? See the evidence</a></p>}
      </section>
      {r.notes && <p className="notes">{r.notes}</p>}
      {r.dispute.note && <section className="contested"><h3>Contested or dual claim</h3><p>{r.dispute.note}</p></section>}
      <section>
        <h3><i style={{ background: party.color }} />{party.label}</h3>
        <p>{stance.party ? <><b>{stance.certainty}.</b> {basis}</> : "No individual alignment is recorded in the sources used for this map, so none is assigned."}</p>
      </section>
      <dl>
        <dt>Record</dt><dd>{r.id}{r.list.number && `, ${config.listLabel} ${r.list.number}`}</dd>
        <dt>Region</dt><dd>{r.see.region}</dd>
        <dt>Area</dt><dd>{r.see.province}</dd>
        <dt>Language</dt><dd>{r.primary_language}</dd>
        <dt>Location</dt><dd>{isPlaced(r) ? at.tier_label.replace(" - ", ", ") : "Not placed"}</dd>
        <dt>Coordinates</dt><dd>{isPlaced(r) ? `${r.location.lat.toFixed(4)}°N, ${Math.abs(r.location.lon).toFixed(4)}°${r.location.lon >= 0 ? "E" : "W"}` : "None given"}</dd>
        <dt>Pleiades</dt><dd>{at.pleiades_id ? <a href={`https://pleiades.stoa.org/places/${at.pleiades_id}`}>{at.pleiades_id}</a> : "No entry used"}</dd>
        <dt>Barrington Atlas</dt><dd>{at.barrington_ref ?? "No entry used"}</dd>
        <dt>Variants</dt><dd>{r.see.variants ?? "No variant recorded"}</dd>
      </dl>
      <section className="sources"><h3>Sources</h3><p>{r.sources.text}.</p></section>
    </article>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><Page /></StrictMode>);
