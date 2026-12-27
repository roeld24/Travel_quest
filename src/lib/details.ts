import { useMemo } from "react";
import { loadDestination, loadSummaries } from "./catalog";
import { ITALIAN_REGIONS, type Location, locate } from "./locations";
import { customAsPlace, type Personal } from "./personal";
import type { Destination, Place, Summary } from "./types";
import { useAsync } from "./useAsync";

type Saved = { place_key: string; destination_id: string; place_id: string; place_name: string; destination_name: string };
const UNKNOWN: Location = { city: "", country: null, region: null };
export interface Detailed<T> { row: T; place: Place; city: string; country: string | null; region: string | null }

/** Completa le righe personali con i dati del catalogo, che resta l'unica copia. */
export function useDetails<T extends Saved>(rows: T[], data: Personal): Detailed<T>[] | undefined {
  const ids = [...new Set(rows.map((r) => r.destination_id))].sort();
  // Una destinazione che non si carica non deve nascondere le altre.
  const loaded = useAsync(async () => {
    const files = await Promise.all(ids.map((id) => loadDestination(id).catch(() => null)));
    return new Map(ids.map((id, i) => [id, files[i] as Destination | null]));
  }, `details:${ids.join()}`);
  return useMemo(() => {
    if (!loaded.data) return undefined;
    return rows.map((row) => {
      const file = loaded.data!.get(row.destination_id);
      const custom = data.custom_places[row.place_id];
      const place = custom ? customAsPlace(custom) : file?.places.find((p) => p.id === row.place_id);
      return {
        row,
        place: place ?? { id: row.place_id, name: row.place_name, cat: [], src: [] },
        ...(file ? locate(file) : { ...UNKNOWN, city: row.destination_name }),
      };
    });
  }, [loaded.data, rows, data.custom_places]);
}

export interface Progress { countries: Set<string>; regions: Set<string>; cities: Set<string> }

/** Risale i livelli di ogni luogo visitato per contare Paesi, regioni e città. */
export function progress(visited: string[], summaries: Summary[]): Progress {
  const byId = new Map(summaries.map((s) => [s.id, s]));
  const result: Progress = { countries: new Set(), regions: new Set(), cities: new Set() };
  for (const id of new Set(visited)) {
    const seen = new Set<string>();
    let region: string | null = null;
    for (let item = byId.get(id); item && !seen.has(item.id); item = item.parent ? byId.get(item.parent) : undefined) {
      seen.add(item.id);
      if (item.type === "city") result.cities.add(item.id);
      if (item.type === "region" && !(region && ITALIAN_REGIONS.has(region))) region = item.id;
      if (item.type === "country") {
        result.countries.add(item.id);
        // Conta la regione più ampia, subito sotto il Paese; in Italia quella amministrativa.
        if (region) result.regions.add(region);
        break;
      }
    }
  }
  return result;
}
/** Le località senza guida non sono nell'elenco generale: contano come città e poi si risale dal livello sopra. */
export const useProgress = (visited: string[]) => {
  const { data } = useAsync(async () => {
    if (!visited.length) return progress([], []);
    const towns = visited.filter((id) => /^G\d/.test(id));
    const [summaries, files] = await Promise.all([loadSummaries(), Promise.all(towns.map((id) => loadDestination(id).catch(() => null)))]);
    const above = files.map((f) => f?.trail.at(-1)?.[0]).filter((id) => id !== undefined);
    const result = progress([...visited, ...above], summaries);
    towns.forEach((id) => result.cities.add(id));
    return result;
  }, `progress:${visited.join()}`);
  return data;
};
