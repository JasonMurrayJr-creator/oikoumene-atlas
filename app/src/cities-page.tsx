import { SiteBar } from "./SiteBar";

/* Every city that has a page, in the order of the alphabet. */
export interface CityEntryInList { id: string; name: string; modern: string; men: number; atLeast: boolean; councils: number; from: number; to: number }

export function CitiesPage({ cities }: { cities: CityEntryInList[] }) {
  return (
    <div className="city">
      <SiteBar page="cities" />
      <main className="cities">
        <h1>Cities</h1>
        <p>Each page follows the bishops of one city through the councils of the atlas: who went, who sent someone in his place, who was deposed, and the years from which no record survives.</p>
        <ul>{cities.map((t) => <li key={t.id}><a href={`./city-${t.id}.html`}><b>{t.name}</b><span>{t.modern}</span><span>{t.atLeast && "At least "}{t.men} bishops, {t.councils} councils, {t.from} to {t.to}</span></a></li>)}</ul>
      </main>
    </div>
  );
}
