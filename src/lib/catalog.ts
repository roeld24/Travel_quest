import type { Country, Destination, Meta, Summary } from "./types";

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
export const loadDestination = (id: string) => load<Destination>(`d/${encodeURIComponent(id)}.json`);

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
