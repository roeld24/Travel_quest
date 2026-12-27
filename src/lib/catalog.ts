import { distance } from "./distance";
import type { Country, Destination, Meta, Place, Summary } from "./types";

const cache = new Map<string, Promise<unknown>>();

export class NotFoundError extends Error {}

/** Legge un file del catalogo una volta sola; un errore non resta in memoria. */
function load<T>(path: string): Promise<T> {
  let request = cache.get(path) as Promise<T> | undefined;
  if (!request) {
    request = fetch(`${import.meta.env.BASE_URL}catalog/${path}`).then((response) => {
      if (response.status === 404) throw new NotFoundError(path);
      if (!response.ok) throw new Error(`Errore ${response.status}`);
      return response.json() as Promise<T>;
    });
    cache.set(path, request);
    request.catch(() => cache.delete(path));
  }
  return request;
}

export const loadMeta = () => load<Meta>("meta.json");
export const loadCountries = () => load<Country[]>("countries.json");
export const loadDestination = (id: string): Promise<Destination> =>
  /^G\d+$/.test(id) ? loadTown(id) : load<Destination>(`d/${encodeURIComponent(id)}.json`);

type Row = [string, string, string | null, Summary["type"], string | null, string | null, number | null, number | null, number, number];
let summaries: Promise<Summary[]> | undefined;

export function loadSummaries(): Promise<Summary[]> {
  summaries ??= load<Row[]>("destinations.json").then((rows) =>
    rows.map(([id, name, alt, type, iso, parent, lat, lon, count, links]) => ({ id, name, alt, type, iso, parent, lat, lon, count, links })),
  );
  summaries.catch(() => (summaries = undefined));
  return summaries;
}

/** Luoghi che contengono una parola che inizia con le tre lettere date. */
export type PlaceHit = [name: string, id: string, destination: string, category: string, importance: number, names: string];
export const loadPlaceHits = (bucket: string) =>
  load<PlaceHit[]>(`s/${bucket}.json`).catch((error) => {
    if (error instanceof NotFoundError) return [] as PlaceHit[];
    throw error;
  });

/** Località senza guida il cui nome contiene una parola che inizia con le tre lettere date. */
export type TownHit = [id: string, name: string, ascii: string, iso: string, population: number];
export const loadTownHits = (bucket: string) =>
  load<TownHit[]>(`t/${bucket}.json`).catch((error) => {
    if (error instanceof NotFoundError) return [] as TownHit[];
    throw error;
  });

const TOWN_SHARDS = 500;
const TOWN_RADIUS = 15_000;
const TOWN_SOURCES = 10;
type Town = [name: string, iso: string, lat: number, lon: number, country: string | null, countryName: string | null];
const towns = new Map<string, Promise<Destination>>();

/** Compone la pagina di una località senza guida con i luoghi delle destinazioni vicine. */
function loadTown(id: string): Promise<Destination> {
  let town = towns.get(id);
  if (!town) {
    town = composeTown(id);
    towns.set(id, town);
    town.catch(() => towns.delete(id));
  }
  return town;
}

async function composeTown(id: string): Promise<Destination> {
  const [shard, all] = await Promise.all([load<Record<string, Town>>(`g/${Number(id.slice(1)) % TOWN_SHARDS}.json`), loadSummaries()]);
  const row = shard[id];
  if (!row) throw new NotFoundError(id);
  const [name, iso, lat, lon, country, countryName] = row;
  const from = (p: { lat: number | null; lon: number | null }) => (p.lat === null || p.lon === null ? Infinity : distance([lat, lon], [p.lat, p.lon]));
  // Una guida copre anche luoghi lontani dal suo centro, quindi si guarda oltre il raggio.
  const nearest = all.filter((d) => (d.type === "city" || d.type === "park") && d.count > 0 && Math.abs((d.lat ?? 99) - lat) < 0.5)
    .map((d) => ({ d, apart: from(d) })).filter((x) => x.apart < TOWN_RADIUS * 3)
    .sort((a, b) => a.apart - b.apart).slice(0, TOWN_SOURCES).map((x) => x.d);
  const files = await Promise.all(nearest.map((d) => loadDestination(d.id)));
  const places = new Map<string, Place>();
  for (const file of files) {
    for (const place of file.places) {
      if (place.near || !place.pos || distance([lat, lon], place.pos) > TOWN_RADIUS) continue;
      const key = /^Q/.test(place.id) ? place.id : `${file.id}:${place.id}`;
      if (!places.has(key)) places.set(key, { ...place, near: file.id, from: file.name });
    }
  }
  const same = files.find((f) => f.iso === iso);
  return {
    id, name, iso, type: "city", position: [lat, lon], town: true, children: [], top: [],
    trail: same?.trail ?? (country && countryName ? [[country, countryName]] : []),
    places: [...places.values()].sort((a, b) => (b.imp ?? 0) - (a.imp ?? 0)),
  };
}
