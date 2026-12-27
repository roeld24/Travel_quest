import type { Destination } from "./types";

/** Le venti regioni: Wikivoyage le raggruppa in aree più ampie, come «Italia centrale». */
export const ITALIAN_REGIONS = new Set([
  "Q1284", "Q1452", "Q1458", "Q1438", "Q1263", "Q1250", "Q1282", "Q1256", "Q1210", "Q1279",
  "Q1443", "Q1216", "Q1447", "Q1462", "Q1460", "Q1273", "Q1237", "Q1280", "Q1222", "Q1243",
]);

export interface Location { city: string; country: string | null; region: string | null }

/** Paese, regione (solo per l'Italia) e città di una destinazione. */
export function locate(file: Pick<Destination, "id" | "type" | "name" | "trail">): Location {
  const region = ITALIAN_REGIONS.has(file.id) ? file.name : (file.trail.find(([id]) => ITALIAN_REGIONS.has(id))?.[1] ?? null);
  return { city: file.name, country: file.type === "country" ? file.name : (file.trail[0]?.[1] ?? null), region };
}

export interface Visited<T> extends Location { id: string; items: T[] }
export interface CountryGroup<T> { country: string; count: number; regions: { region: string | null; cities: Visited<T>[] }[] }

/** Raccoglie le città per Paese e regione, tutto in ordine alfabetico. */
export function byCountry<T>(cities: Visited<T>[]): CountryGroup<T>[] {
  const order = (a: string | null, b: string | null) => (a ?? "").localeCompare(b ?? "", "it");
  const countries = new Map<string, Map<string | null, Visited<T>[]>>();
  for (const city of [...cities].sort((a, b) => order(a.city, b.city))) {
    const country = city.country ?? "Altre destinazioni";
    const regions = countries.get(country) ?? new Map();
    regions.set(city.region, [...(regions.get(city.region) ?? []), city]);
    countries.set(country, regions);
  }
  return [...countries].sort(([a], [b]) => order(a, b)).map(([country, regions]) => ({
    country,
    count: [...regions.values()].flat().reduce((sum, c) => sum + c.items.length, 0),
    regions: [...regions].sort(([a], [b]) => order(a, b)).map(([region, list]) => ({ region, cities: list })),
  }));
}
