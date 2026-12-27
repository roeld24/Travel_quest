import { type ReactNode, useMemo } from "react";
import { Link } from "react-router";
import { Photo } from "../components/Photo";
import { usePersonalFilters } from "../components/PersonalFilters";
import { Loading } from "../components/Status";
import { TripYears } from "../components/TripYears";
import { Stars } from "../components/VisitForm";
import { loadDestination } from "../lib/catalog";
import { categoryColor } from "../lib/categories";
import { type Detailed, useDetails } from "../lib/details";
import { byCountry, locate, type Visited } from "../lib/locations";
import { driveUrl, type Visit, visitedDestinations } from "../lib/personal";
import { usePersonal } from "../lib/store";
import { useAsync } from "../lib/useAsync";
import { Empty } from "./BucketPage";

const EMPTY = "Qui trovi i luoghi che hai visitato, raccolti per Paese e città. Apri un luogo e tocca Visitato per aggiungere voto e commento.";
type City = Visited<Detailed<Visit>>;

/** Struttura comune a Visitati e Ricordi: Paese, regione per l'Italia, città. */
function ByPlace({ title, summary, children }: { title: string; summary: (visits: number) => string; children: (city: City) => ReactNode }) {
  const { data } = usePersonal();
  const rows = useMemo(() => Object.values(data.visits), [data.visits]);
  const items = useDetails(rows, data);
  const { found, controls, filtered } = usePersonalFilters(items ?? [], (visit) => (data.trips[visit.destination_id]?.years ?? []).map(String));
  // Anche una città con i soli anni, senza luoghi segnati, è una città visitata.
  const ids = visitedDestinations(data);
  const places = useAsync(
    () => Promise.all(ids.map(async (id) => ({ id, ...(await loadDestination(id).then(locate).catch(() => ({ city: data.trips[id]?.destination_name ?? rows.find((r) => r.destination_id === id)?.destination_name ?? "", country: null, region: null }))) }))),
    `locations:${ids.join()}`,
  );
  if (!ids.length) return <Empty title={title} text={EMPTY} />;
  if (!items || !places.data) return <Loading />;
  const cities = places.data
    .map((place) => ({ ...place, items: found.filter((i) => i.row.destination_id === place.id).sort((a, b) => b.row.created_at.localeCompare(a.row.created_at)) }))
    .filter((city) => city.items.length || !filtered);
  return (
    <>
      <h1 className="text-4xl">{title}</h1>
      <p className="mt-1 text-soft">{summary(rows.length)}</p>
      {rows.length > 0 && controls}
      {!cities.length && <p className="py-10 text-center text-soft">Nessun luogo con questi filtri.</p>}
      {byCountry(cities).map(({ country, count, regions }) => (
        <section key={country} className="mt-10">
          <h2 className="display border-b border-line pb-2 text-3xl">{country} <span className="font-sans text-base text-soft">{count === 1 ? "1 luogo" : `${count} luoghi`}</span></h2>
          {regions.map(({ region, cities: list }) => (
            <div key={region ?? ""}>
              {region && <h3 className="mt-6 text-xl font-semibold text-sage">{region}</h3>}
              {list.map((city) => (
                <section key={city.id} className="mt-5" aria-label={city.city}>
                  <h4 className="text-2xl font-semibold"><Link to={`/d/${city.id}`} className="underline-offset-4 hover:underline">{city.city}</Link></h4>
                  <TripYears id={city.id} name={city.city} plain />
                  {children(city)}
                </section>
              ))}
            </div>
          ))}
        </section>
      ))}
    </>
  );
}

export function VisitedPage() {
  return (
    <ByPlace title="Visitati" summary={(n) => (n === 1 ? "1 esperienza completata" : `${n} esperienze completate`)}>
      {(city) => (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
          {city.items.map(({ row, place }) => (
            <li key={row.place_key}>
              <Link to={`/d/${row.destination_id}/${row.place_id}`} className="relative block aspect-4/3 overflow-hidden rounded-xl">
                <Photo file={place.img} name={place.name} tint={categoryColor(place.cat[0])} className="absolute inset-0 size-full" />
                <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/90 to-transparent p-3 pt-12 leading-tight font-semibold wrap-break-word">{place.name}{row.rating && <span className="block"><Stars value={row.rating} /></span>}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ByPlace>
  );
}

export function MemoriesPage() {
  const { data } = usePersonal();
  return (
    <ByPlace title="Ricordi" summary={() => "I tuoi voti, i commenti e le fotografie, città per città."}>
      {(city) => {
        const photos = driveUrl(data.drive_links[city.id]?.url ?? "");
        return (
          <>
            {photos
              ? <a href={photos} target="_blank" rel="noreferrer" className="mt-3 inline-grid h-11 place-items-center rounded-full bg-sage px-6 font-semibold text-night">Apri fotografie</a>
              : <p className="mt-3 text-soft">La cartella fotografica non è ancora collegata. <Link to={`/d/${city.id}`} className="text-ink underline">Collegala</Link></p>}
            <ul className="mt-4 grid gap-4 lg:grid-cols-2">
              {city.items.map(({ row, place }) => (
                <li key={row.place_key} className="grid grid-cols-[5.5rem_1fr] gap-4 rounded-2xl bg-deep p-3">
                  <Photo file={place.img} name={place.name} tint={categoryColor(place.cat[0])} className="h-full min-h-22 w-full rounded-xl" />
                  <div className="min-w-0 py-1">
                    <h5 className="text-lg leading-snug font-semibold wrap-break-word"><Link to={`/d/${row.destination_id}/${row.place_id}`} className="underline-offset-4 hover:underline">{place.name}</Link></h5>
                    {row.rating && <Stars value={row.rating} />}
                    {row.comment && <p className="mt-1 whitespace-pre-line wrap-break-word">{row.comment}</p>}
                    {row.notes && <p className="mt-1 text-sm whitespace-pre-line text-soft wrap-break-word">{row.notes}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </>
        );
      }}
    </ByPlace>
  );
}
