import { useMemo } from "react";
import { Link, useParams } from "react-router";
import { MapView } from "../components/MapView";
import { Photo } from "../components/Photo";
import { Failure, Loading } from "../components/Status";
import { loadDestination } from "../lib/catalog";
import { categoryColor, categoryLabel } from "../lib/categories";
import { mapsLink, photoPage, safeUrl, sourceLink } from "../lib/links";
import { useAsync } from "../lib/useAsync";
import { NotFoundPage } from "./NotFoundPage";

export function PlacePage() {
  const { id = "", place: placeId = "" } = useParams();
  const { data, error, retry } = useAsync(() => loadDestination(id), id);
  const place = data?.places.find((p) => p.id === placeId);
  const points = useMemo(
    () => (place?.pos ? [{ id: place.id, name: place.name, lat: place.pos[0], lon: place.pos[1], color: categoryColor(place.cat[0]) }] : []),
    [place],
  );
  if (error) return <Failure error={error} retry={retry} />;
  if (!data) return <Loading />;
  if (!place) return <NotFoundPage />;
  const site = safeUrl(place.url);
  const dated = place.src.map((s) => s[2]).filter((d) => d !== null).sort().at(-1);
  const facts: [string, string | undefined][] = [["Indirizzo", place.addr], ["Come arrivare", place.dir], ["Orari", place.hours], ["Prezzo", place.price]];
  const link = "underline underline-offset-4";
  return (
    <article>
      <Link to={`/d/${data.id}`} className="inline-flex min-h-11 items-center text-sage">Torna a {data.name}</Link>
      <div className="mt-2 grid gap-8 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <Photo file={place.img} name={place.name} width={1024} tint={categoryColor(place.cat[0])} className="aspect-4/3 w-full rounded-3xl" />
          {place.img && <a href={photoPage(place.img)} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-soft underline">Autore e licenza della foto</a>}
        </div>
        <div>
          <p style={{ color: categoryColor(place.cat[0]) }}>{place.cat.map(categoryLabel).join(", ")}</p>
          <h1 className="mt-1 text-4xl leading-tight wrap-break-word">{place.name}</h1>
          {place.desc && <p lang={place.lang} className="mt-5 text-lg leading-relaxed">{place.desc}</p>}
          <dl className="mt-6 space-y-4">
            {facts.filter(([, value]) => value).map(([label, value]) => <div key={label}><dt className="text-sm text-soft">{label}</dt><dd>{value}</dd></div>)}
          </dl>
          {(place.hours || place.price) && <p className="mt-4 text-sm text-soft">Orari e prezzi sono da verificare prima della visita{dated && `: la guida risale al ${new Date(`${dated}T12:00:00`).toLocaleDateString("it-IT")}`}.</p>}
          <p className="mt-6 flex flex-wrap gap-x-5 gap-y-3">
            {site && <a className={link} href={site} target="_blank" rel="noreferrer">Sito ufficiale</a>}
            {place.wiki && <a className={link} href={place.wiki} target="_blank" rel="noreferrer">Wikipedia</a>}
            {place.pos && <a className={link} href={mapsLink(place.pos)} target="_blank" rel="noreferrer">Apri in OpenStreetMap</a>}
          </p>
          <p className="mt-6 text-sm text-soft">Fonti: {place.src.map(sourceLink).filter((l) => l !== null).map((l, i) => <span key={l.url}>{i > 0 && ", "}<a href={l.url} target="_blank" rel="noreferrer" className="underline">{l.label}</a></span>)}</p>
        </div>
      </div>
      {place.pos && <MapView points={points} center={place.pos} zoom={15} className="mt-8 h-80" />}
    </article>
  );
}
