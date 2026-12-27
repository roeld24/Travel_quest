import { useMemo } from "react";
import { Link } from "react-router";
import { Photo } from "../components/Photo";
import { usePersonalFilters } from "../components/PersonalFilters";
import { Loading } from "../components/Status";
import { Stars } from "../components/VisitForm";
import { categoryColor } from "../lib/categories";
import { type Detailed, useDetails } from "../lib/details";
import { driveUrl, type Visit } from "../lib/personal";
import { usePersonal } from "../lib/store";
import { Empty } from "./BucketPage";

const EMPTY = "Qui trovi i luoghi che hai visitato. Apri un luogo e tocca Visitato per registrare data, voto e commento.";
const year = (visit: Visit) => visit.visited_on?.slice(0, 4);
const newest = (a: Detailed<Visit>, b: Detailed<Visit>) =>
  (b.row.visited_on ?? "").localeCompare(a.row.visited_on ?? "") || b.row.created_at.localeCompare(a.row.created_at);
const local = (date: string, options: Intl.DateTimeFormatOptions) => new Date(`${date}T12:00:00`).toLocaleDateString("it-IT", options);

function useVisits() {
  const { data } = usePersonal();
  const rows = useMemo(() => Object.values(data.visits), [data.visits]);
  const items = useDetails(rows, data);
  return { data, rows, items, ...usePersonalFilters(items ?? [], year) };
}

export function VisitedPage() {
  const { rows, items, found, controls } = useVisits();
  if (!rows.length) return <Empty title="Visitati" text={EMPTY} />;
  if (!items) return <Loading />;
  return (
    <>
      <h1 className="text-4xl">Visitati</h1>
      <p className="mt-1 text-soft">{rows.length === 1 ? "1 esperienza completata" : `${rows.length} esperienze completate`}</p>
      {controls}
      {!found.length && <p className="py-10 text-center text-soft">Nessun luogo con questi filtri.</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
        {[...found].sort(newest).map(({ row, place, city }) => (
          <li key={row.place_key}>
            <Link to={`/d/${row.destination_id}/${row.place_id}`} className="relative block aspect-4/5 overflow-hidden rounded-xl">
              <Photo file={place.img} name={place.name} tint={categoryColor(place.cat[0])} className="absolute inset-0 size-full" />
              <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/90 to-transparent p-3 pt-12 leading-tight font-semibold wrap-break-word">{place.name}<span className="block text-sm font-normal text-white/80">{city}</span>{row.rating && <Stars value={row.rating} />}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export function MemoriesPage() {
  const { data, rows, items, found, controls } = useVisits();
  if (!rows.length) return <Empty title="Ricordi" text={EMPTY} />;
  if (!items) return <Loading />;
  const months = new Map<string, Detailed<Visit>[]>();
  for (const item of [...found].sort(newest)) {
    const title = item.row.visited_on ? local(item.row.visited_on, { month: "long", year: "numeric" }) : "Senza data";
    months.set(title, [...(months.get(title) ?? []), item]);
  }
  return (
    <>
      <h1 className="text-4xl">Ricordi</h1>
      {controls}
      {!found.length && <p className="py-10 text-center text-soft">Nessun ricordo con questi filtri.</p>}
      {[...months].map(([title, list]) => (
        <section key={title} className="mt-8">
          <h2 className="display text-2xl first-letter:uppercase">{title}</h2>
          <ul className="mt-4 space-y-4">
            {list.map(({ row, place, city, country }) => {
              const photos = driveUrl(data.drive_links[row.destination_id]?.url ?? "");
              return (
                <li key={row.place_key} className="grid grid-cols-[5.5rem_1fr] gap-4 rounded-2xl bg-deep p-3 sm:grid-cols-[11rem_1fr]">
                  <Photo file={place.img} name={place.name} tint={categoryColor(place.cat[0])} className="h-full min-h-28 w-full rounded-xl" />
                  <div className="min-w-0 py-1">
                    <h3 className="text-lg leading-snug font-semibold wrap-break-word"><Link to={`/d/${row.destination_id}/${row.place_id}`} className="underline-offset-4 hover:underline">{place.name}</Link></h3>
                    <p className="text-soft">{[city, country !== city && country].filter(Boolean).join(", ")}{row.visited_on && `, ${local(row.visited_on, { day: "numeric", month: "long" })}`}</p>
                    {row.rating && <Stars value={row.rating} />}
                    {row.comment && <p className="mt-2 whitespace-pre-line wrap-break-word">{row.comment}</p>}
                    {photos ? <a href={photos} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center text-sage underline underline-offset-4">Apri fotografie</a> : <p className="mt-2 text-sm text-soft">Cartella fotografica non ancora collegata.</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
