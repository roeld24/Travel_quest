import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Photo } from "../components/Photo";
import { PlaceActions } from "../components/PlaceActions";
import { usePersonalFilters } from "../components/PersonalFilters";
import { Loading } from "../components/Status";
import { categoryColor, categoryLabel } from "../lib/categories";
import { useDetails } from "../lib/details";
import { todoList, type Favorite } from "../lib/personal";
import { save, usePersonal } from "../lib/store";

const PRIORITIES = { 1: "Priorità alta", 2: "Priorità media", 3: "Priorità bassa" } as const;

export function BucketPage() {
  const { data } = usePersonal();
  const rows = useMemo(() => todoList(data), [data]);
  const items = useDetails(rows, data);
  const { found, controls } = usePersonalFilters(items ?? []);
  const [grid, setGrid] = useState(true);
  const [byName, setByName] = useState(false);
  if (!rows.length) return <Empty title="Bucket List" text="Qui trovi le cose che vuoi vedere. Apri una città e tocca il cuore sui luoghi che ti interessano." />;
  if (!items) return <Loading />;
  const sorted = [...found].sort((a, b) => (byName ? a.place.name.localeCompare(b.place.name, "it") : a.row.priority - b.row.priority || b.row.created_at.localeCompare(a.row.created_at)));
  const priority = (row: Favorite) => (
    <select aria-label={`Priorità di ${row.place_name}`} value={row.priority} onChange={(e) => save("favorites", { ...row, priority: Number(e.target.value) })} className="h-11 rounded-xl border border-line bg-night px-2 text-[15px]">
      {Object.entries(PRIORITIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select>
  );
  return (
    <>
      <h1 className="text-4xl">Bucket List</h1>
      <p className="mt-1 text-soft">{rows.length === 1 ? "1 cosa da fare" : `${rows.length} cose da fare`}</p>
      {controls}
      <div className="mb-5 flex flex-wrap gap-3">
        <button onClick={() => setGrid(!grid)} className="h-11 rounded-xl border border-line px-4 hover:bg-raised">{grid ? "Vedi come lista" : "Vedi con foto"}</button>
        <button onClick={() => setByName(!byName)} className="h-11 rounded-xl border border-line px-4 hover:bg-raised">{byName ? "Ordina per priorità" : "Ordina per nome"}</button>
      </div>
      {!sorted.length && <p className="py-10 text-center text-soft">Nessun luogo con questi filtri.</p>}
      <ul className={grid ? "grid gap-5 sm:grid-cols-2 lg:grid-cols-3" : "divide-y divide-line"}>
        {sorted.map(({ row, place, city, country }) => (
          <li key={row.place_key} className={grid ? "overflow-hidden rounded-xl bg-deep" : "flex flex-wrap items-center justify-between gap-3 py-3"}>
            <Link to={`/d/${row.destination_id}/${row.place_id}`} className="block min-w-0">
              {grid && <Photo file={place.img} name={place.name} tint={categoryColor(place.cat[0])} className="h-40 w-full" />}
              <div className={grid ? "px-4 pt-4" : ""}>
                <h2 className="text-lg leading-snug font-semibold wrap-break-word">{place.name}</h2>
                <p className="text-soft">{[city, country !== city && country].filter(Boolean).join(", ")}</p>
                <p className="text-sm" style={{ color: categoryColor(place.cat[0]) }}>{place.cat.map(categoryLabel).join(", ")}</p>
              </div>
            </Link>
            <div className={`flex items-center justify-between gap-3 ${grid ? "p-4" : ""}`}><PlaceActions place={row} compact />{priority(row)}</div>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <>
      <h1 className="text-4xl">{title}</h1>
      <p className="mt-4 mb-7 max-w-lg text-lg text-soft">{text}</p>
      <Link to="/esplora" className="inline-grid h-12 place-items-center rounded-full bg-sage px-6 font-semibold text-night">Esplora i Paesi</Link>
    </>
  );
}
