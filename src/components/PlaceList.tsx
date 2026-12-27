import { useMemo, useState } from "react";
import { Link } from "react-router";
import { CATEGORIES, categoryColor, categoryLabel } from "../lib/categories";
import { matches, words } from "../lib/search";
import { placeRef, statusOf, type Status } from "../lib/personal";
import { usePersonal } from "../lib/store";
import type { Place } from "../lib/types";
import { Photo } from "./Photo";
import { PlaceActions } from "./PlaceActions";

type Order = "importance" | "name" | "category";
const PAGE = 24;

export function PlaceList({ destination, places, category, onCategory }: { destination: { id: string; name: string; town?: boolean }; places: Place[]; category: string; onCategory: (c: string) => void }) {
  const [text, setText] = useState("");
  const [order, setOrder] = useState<Order>("importance");
  const [status, setStatus] = useState<Status | "">("");
  const { data } = usePersonal();
  const [view, setView] = useState<"grid" | "list">("grid");
  const [shown, setShown] = useState(PAGE);
  const counts = useMemo(() => {
    const result: Record<string, number> = {};
    for (const place of places) for (const key of place.cat) result[key] = (result[key] ?? 0) + 1;
    return result;
  }, [places]);
  const visible = useMemo(() => {
    const query = words(text);
    const found = places.filter((p) => (!category || p.cat.includes(category)) && matches(query, `${p.name} ${p.desc ?? ""}`)
      && (!status || statusOf(data, placeRef(destination, p).place_key) === status));
    if (order === "name") found.sort((a, b) => a.name.localeCompare(b.name, "it"));
    if (order === "category") {
      const rank = Object.keys(CATEGORIES);
      found.sort((a, b) => rank.indexOf(a.cat[0]!) - rank.indexOf(b.cat[0]!));
    }
    return found;
  }, [places, category, text, order, status, data, destination]);
  const chip = (active: boolean) =>
    `min-h-11 shrink-0 rounded-full border px-4 transition-colors ${active ? "border-sage bg-sage font-semibold text-night" : "border-line hover:bg-raised"}`;
  const pick = (key: string) => { onCategory(key); setShown(PAGE); };

  return (
    <section aria-label="Cose da vedere e da fare">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-3 sm:mx-0 sm:flex-wrap sm:px-0">
        <button aria-pressed={!category} onClick={() => pick("")} className={chip(!category)}>Tutte {places.length}</button>
        {Object.keys(CATEGORIES).filter((key) => counts[key]).map((key) => (
          <button key={key} aria-pressed={category === key} onClick={() => pick(key)} className={chip(category === key)}>{categoryLabel(key)} {counts[key]}</button>
        ))}
      </div>
      <div className="mb-5 flex flex-wrap gap-3">
        <input id="place-filter" type="search" value={text} onChange={(e) => { setText(e.target.value); setShown(PAGE); }} placeholder="Filtra per nome" aria-label="Filtra per nome" className="h-11 min-w-0 flex-1 basis-48 rounded-xl border border-line bg-deep px-4 placeholder:text-soft" />
        <select id="place-status" value={status} onChange={(e) => { setStatus(e.target.value as Status | ""); setShown(PAGE); }} aria-label="Stato" className="h-11 rounded-xl border border-line bg-deep px-3">
          <option value="">Tutti gli stati</option>
          <option value="todo">Da vedere</option>
          <option value="visited">Visitati</option>
          <option value="none">Non selezionati</option>
        </select>
        <select id="place-order" value={order} onChange={(e) => setOrder(e.target.value as Order)} aria-label="Ordina" className="h-11 rounded-xl border border-line bg-deep px-3">
          <option value="importance">Più importanti</option>
          <option value="category">Per categoria</option>
          <option value="name">Per nome</option>
        </select>
        <button onClick={() => setView(view === "grid" ? "list" : "grid")} className="h-11 rounded-xl border border-line px-4 hover:bg-raised">{view === "grid" ? "Vedi come lista" : "Vedi con foto"}</button>
      </div>
      {!visible.length && <p className="py-10 text-center text-soft">Nessuna voce con questi filtri.</p>}
      <ul className={view === "grid" ? "grid gap-5 sm:grid-cols-2 lg:grid-cols-3" : "divide-y divide-line"}>
        {visible.slice(0, shown).map((place) => (
          <li key={place.id} className={view === "grid" ? "relative" : "flex items-center gap-3"}>
            {view === "grid" ? (
              <Link to={`/d/${destination.id}/${place.id}`} className="group block h-full overflow-hidden rounded-xl bg-deep transition-colors hover:bg-raised">
                <div className="overflow-hidden"><Photo file={place.img} name={place.name} tint={categoryColor(place.cat[0])} className="h-44 w-full transition-transform duration-500 group-hover:scale-105" /></div>
                <div className="p-4">
                  <h3 className="text-lg leading-snug font-semibold wrap-break-word">{place.name}</h3>
                  <p className="text-sm" style={{ color: categoryColor(place.cat[0]) }}>{place.cat.map(categoryLabel).join(", ")}</p>
                  {place.desc && <p lang={place.lang} className="mt-2 line-clamp-3 text-[15px] text-soft">{place.desc}</p>}
                </div>
              </Link>
            ) : (
              <Link to={`/d/${destination.id}/${place.id}`} className="flex min-h-14 min-w-0 flex-1 items-center justify-between gap-4 px-2 py-2 hover:bg-deep">
                <span className="font-semibold">{place.name}</span>
                <span className="shrink-0 text-sm text-soft">{categoryLabel(place.cat[0]!)}</span>
              </Link>
            )}
            <div className={view === "grid" ? "absolute top-3 right-3" : ""}><PlaceActions place={placeRef(destination, place)} compact /></div>
          </li>
        ))}
      </ul>
      {visible.length > shown && <div className="mt-6 text-center"><button onClick={() => setShown((n) => n + PAGE)} className="h-11 rounded-full border border-line px-6 hover:bg-raised">Mostra altre voci ({visible.length - shown})</button></div>}
    </section>
  );
}
