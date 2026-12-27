import { Account } from "../components/Account";
import { Backup } from "../components/Backup";
import { loadMeta } from "../lib/catalog";
import { useAsync } from "../lib/useAsync";

const SOURCES = [
  ["Wikivoyage", "https://www.wikivoyage.org", "Guide, descrizioni e consigli", "CC BY-SA 4.0"],
  ["Wikidata", "https://www.wikidata.org", "Nomi, posizioni, notorietà e piatti tipici", "CC0"],
  ["Wikimedia Commons", "https://commons.wikimedia.org", "Fotografie, con autore e licenza nella pagina di ogni immagine", "Varia per immagine"],
  ["GeoNames", "https://www.geonames.org", "Paesi e continenti", "CC BY 4.0"],
  ["OpenStreetMap e OpenFreeMap", "https://www.openstreetmap.org/copyright", "Mappe e spiagge", "ODbL"],
];

export function SettingsPage() {
  const { data } = useAsync(loadMeta, "meta");
  return (
    <>
      <h1 className="text-4xl">Impostazioni</h1>
      <Account />
      <Backup />
      <h2 className="mt-10 text-2xl font-semibold">Fonti del catalogo</h2>
      {data && <p className="mt-1 text-soft">Ultimo aggiornamento: {new Date(`${data.built}T12:00:00`).toLocaleDateString("it-IT", { dateStyle: "long" })}</p>}
      <ul className="mt-4 divide-y divide-line">
        {SOURCES.map(([name, url, use, licence]) => (
          <li key={name} className="py-4"><a href={url} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">{name}</a><p className="text-soft">{use}. Licenza: {licence}.</p></li>
        ))}
      </ul>
    </>
  );
}
