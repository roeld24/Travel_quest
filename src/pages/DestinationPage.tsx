import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { AddPlace } from "../components/AddPlace";
import { DestinationGrid } from "../components/DestinationGrid";
import { DriveBox } from "../components/DriveBox";
import { TripYears } from "../components/TripYears";
import { MapView } from "../components/MapView";
import { Photo } from "../components/Photo";
import { PlaceList } from "../components/PlaceList";
import { Failure, Loading } from "../components/Status";
import { loadDestination } from "../lib/catalog";
import { categoryColor } from "../lib/categories";
import { flag, photoPage, sourceLink } from "../lib/links";
import { customAsPlace, placeRef, statusOf } from "../lib/personal";
import { rememberDestination } from "../lib/recent";
import { usePersonal } from "../lib/store";
import type { Destination } from "../lib/types";
import { useAsync } from "../lib/useAsync";

const ZOOM = { continent: 3, country: 4.5, region: 7, city: 12, park: 10 };

export function DestinationPage() {
  const { id = "" } = useParams();
  const { data, error, retry } = useAsync(() => loadDestination(id), id);
  const custom = usePersonal().data.custom_places;
  const item = useMemo(
    () => data && { ...data, places: [...Object.values(custom).filter((c) => c.destination_id === id).map(customAsPlace), ...data.places] },
    [data, custom, id],
  );
  if (error) return <Failure error={error} retry={retry} />;
  if (!item) return <Loading />;
  return <Content key={id} item={item} />;
}

function Content({ item }: { item: Destination }) {
  const [category, setCategory] = useState("");
  const [showMap, setShowMap] = useState(false);
  useEffect(() => {
    rememberDestination({ id: item.id, name: item.name, type: item.type, img: item.image, n: item.places.length });
    document.title = `${item.name} · My Travel Quest`;
    return () => void (document.title = "My Travel Quest");
  }, [item]);
  const points = useMemo(
    () => item.places.filter((p) => p.pos && (!category || p.cat.includes(category)))
      .map((p) => ({ id: p.id, name: p.name, lat: p.pos![0], lon: p.pos![1], color: categoryColor(category || p.cat[0]), to: `/d/${item.id}/${p.id}` })),
    [item, category],
  );
  const regions = item.children.filter((c) => c.type === "region" || c.type === "country");
  const cities = item.type === "country" ? item.top : item.children.filter((c) => c.type === "city");
  const parks = item.children.filter((c) => c.type === "park");
  const { data } = usePersonal();
  const states = item.places.map((p) => statusOf(data, placeRef(item, p).place_key));
  const visited = states.filter((s) => s === "visited").length;
  const todo = states.filter((s) => s === "todo").length;
  const near = item.places.filter((p) => p.near).length;

  return (
    <article>
      <header className="relative isolate flex min-h-72 items-end overflow-hidden rounded-3xl bg-deep sm:min-h-96">
        <Photo file={item.image} name="" width={1280} className="absolute inset-0 -z-20 size-full" />
        <div className="absolute inset-0 -z-10 bg-linear-to-t from-black/90 via-black/35 to-transparent" />
        <div className="w-full p-6 sm:p-10">
          <nav aria-label="Percorso" className="flex flex-wrap gap-x-2 text-[15px]">
            {item.trail.map(([id, name]) => <span key={id}><Link to={`/d/${id}`} className="underline-offset-4 hover:underline">{name}</Link> <span aria-hidden="true">/</span></span>)}
          </nav>
          <h1 className="mt-1 text-4xl leading-tight wrap-break-word sm:text-6xl">{item.type === "country" && flag(item.iso)} {item.name}</h1>
          <p className="mt-2 text-lg">{item.places.length ? `${item.places.length} cose da vedere e da fare` : "Scegli una zona per vedere cosa fare"}</p>
        </div>
      </header>

      {item.town && <p className="mt-7 max-w-3xl text-lg leading-relaxed">Nessuna guida descrive {item.name}. Qui trovi i luoghi entro 15 km, presi dalle destinazioni vicine.</p>}
      {item.description && <p lang={item.lang} className="mt-7 max-w-3xl text-lg leading-relaxed">{item.description}</p>}
      <p className="mt-3 text-sm text-soft">
        {item.guides?.map(sourceLink).filter((l) => l !== null).map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="mr-4 underline">{l.label}</a>)}
        {item.wikipedia && <a href={item.wikipedia} target="_blank" rel="noreferrer" className="mr-4 underline">Wikipedia</a>}
        {item.image && <a href={photoPage(item.image)} target="_blank" rel="noreferrer" className="underline">Autore e licenza della foto</a>}
      </p>

      {visited + todo > 0 && (
        <div className="mt-6 max-w-xl">
          <p><strong>{visited}</strong> {visited === 1 ? "visitato" : "visitati"}, <strong>{todo}</strong> da vedere</p>
          <div role="progressbar" aria-label="Completamento" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((100 * visited) / (visited + todo))} className="mt-2 h-2.5 overflow-hidden rounded-full bg-raised">
            <div className="h-full rounded-full bg-sage" style={{ width: `${(100 * visited) / (visited + todo)}%` }} />
          </div>
          <p className="mt-1 text-sm text-soft">{Math.round((100 * visited) / (visited + todo))}% della tua lista completato</p>
        </div>
      )}
      {item.type !== "continent" && <><TripYears id={item.id} name={item.name} /><DriveBox id={item.id} name={item.name} /></>}

      {regions.length > 0 && <Section title={item.type === "country" ? "Regioni" : "Zone"}><DestinationGrid items={regions} step={8} /></Section>}
      {cities.length > 0 && <Section title={item.type === "country" ? "Città principali" : "Città"}><DestinationGrid items={cities} step={8} /></Section>}
      {parks.length > 0 && <Section title="Parchi e siti"><DestinationGrid items={parks} step={4} /></Section>}

      {item.places.length > 0 && (
        <Section title="Cose da vedere e da fare">
          {near > 0 && !item.town && <p className="mb-4 text-soft">Questa località è piccola: {near === 1 ? "una voce arriva" : `${near} voci arrivano`} dalle guide delle località vicine.</p>}
          {item.position && points.length > 0 && (
            <div className="mb-6">
              {showMap ? <MapView points={points} center={item.position} zoom={ZOOM[item.type]} className="h-96" /> : null}
              <button onClick={() => setShowMap(!showMap)} aria-expanded={showMap} className="mt-3 h-11 rounded-full border border-line px-5 hover:bg-raised">{showMap ? "Nascondi la mappa" : "Mostra sulla mappa"}</button>
            </div>
          )}
          <PlaceList destination={item} places={item.places} category={category} onCategory={setCategory} />
        </Section>
      )}
      {item.type !== "continent" && <AddPlace destination={item} />}
    </article>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="mt-10"><h2 className="mb-4 text-2xl font-semibold">{title}</h2>{children}</section>;
}
