import type { Place } from "./types";

interface PlaceRef {
  place_key: string;
  destination_id: string;
  place_id: string;
  place_name: string;
  destination_name: string;
}
export interface Favorite extends PlaceRef { priority: number; created_at: string }
export interface Visit extends PlaceRef {
  rating: number | null;
  comment: string | null;
  notes: string | null;
  created_at: string;
}
export interface DriveLink { destination_id: string; destination_name: string; url: string }
/** Anni dei viaggi in una destinazione; un anno ripetuto vale due viaggi. */
export interface Trip { destination_id: string; destination_name: string; years: number[] }
export interface CustomPlace {
  place_id: string;
  destination_id: string;
  destination_name: string;
  name: string;
  category: string;
  description: string | null;
  lat: number | null;
  lon: number | null;
  created_at: string;
}

export interface Personal {
  favorites: Record<string, Favorite>;
  visits: Record<string, Visit>;
  drive_links: Record<string, DriveLink>;
  trips: Record<string, Trip>;
  custom_places: Record<string, CustomPlace>;
}
export type Table = keyof Personal;
export type Row<T extends Table> = Personal[T][string];

/** Campo che identifica una riga in ogni tabella. */
export const KEYS = { favorites: "place_key", visits: "place_key", drive_links: "destination_id", trips: "destination_id", custom_places: "place_id" } as const;
export const TABLES = Object.keys(KEYS) as Table[];
export const emptyPersonal = (): Personal => ({ favorites: {}, visits: {}, drive_links: {}, trips: {}, custom_places: {} });

/** Gli anni validi, in ordine. */
export const validYears = (years: unknown): number[] =>
  Array.isArray(years) ? years.filter((y) => Number.isInteger(y) && y >= 1900 && y <= 2200).slice(0, 200).sort((a, b) => a - b) : [];

/** Destinazioni in cui la persona è stata: per un luogo visitato o per un anno segnato. */
export const visitedDestinations = (data: Personal) =>
  [...new Set([...Object.values(data.visits), ...Object.values(data.trips)].map((r) => r.destination_id))].sort();

/** Modifica non ancora arrivata al server; `row` nullo significa cancellazione. */
export interface Change { table: Table; key: string; row: object | null }

export function applyChange(data: Personal, { table, key, row }: Change): Personal {
  const rows: Record<string, object> = { ...data[table] };
  if (row) rows[key] = row;
  else delete rows[key];
  return { ...data, [table]: rows };
}

/** Conta solo l'ultima modifica di ogni riga. */
export function enqueue(queue: Change[], change: Change): Change[] {
  return [...queue.filter((c) => c.table !== change.table || c.key !== change.key), change];
}

/** I dati del server con sopra le modifiche locali ancora in attesa. */
export const reconcile = (server: Personal, queue: Change[]) => queue.reduce(applyChange, server);

/**
 * Lo stesso luogo può comparire in più destinazioni: con l'identificativo Wikidata
 * lo stato è condiviso. Gli altri identificativi sono unici solo nella destinazione.
 */
export function placeRef(destination: { id: string; name: string; town?: boolean }, place: Place): PlaceRef {
  const owner = place.near ?? destination.id;
  // In una località senza guida tutto è preso dai dintorni, ma il viaggio è lì.
  const borrowed = place.near && !destination.town;
  return {
    place_key: /^[QC]/.test(place.id) ? place.id : `${owner}:${place.id}`,
    destination_id: borrowed ? owner : destination.id,
    place_id: place.id,
    place_name: place.name,
    destination_name: borrowed ? (place.from ?? owner) : destination.name,
  };
}

export type Status = "todo" | "visited" | "none";
export function statusOf(data: Personal, key: string): Status {
  if (data.visits[key]) return "visited";
  return data.favorites[key] ? "todo" : "none";
}

/** Cose da fare: i preferiti non ancora visitati. */
export const todoList = (data: Personal) => Object.values(data.favorites).filter((f) => !data.visits[f.place_key]);

export function customAsPlace(custom: CustomPlace): Place {
  return {
    id: custom.place_id,
    name: custom.name,
    cat: [custom.category],
    desc: custom.description ?? undefined,
    lang: "it",
    pos: custom.lat !== null && custom.lon !== null ? [custom.lat, custom.lon] : undefined,
    src: [],
    custom: true,
  };
}

/** Accetta solo link di Google Drive, aggiungendo https se manca. */
export function driveUrl(text: string): string | null {
  const value = text.trim();
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (url.hostname !== "drive.google.com") return null;
    url.protocol = "https:";
    return url.href;
  } catch {
    return null;
  }
}

/** Verifica un backup prima di usarlo: chi lo apre potrebbe averlo modificato. */
export function parseBackup(text: string): Change[] {
  const content = JSON.parse(text);
  if (content?.app !== "my-travel-quest" || typeof content.data !== "object") throw new Error("Non è un backup di My Travel Quest.");
  return TABLES.flatMap((table) =>
    Object.values((content.data[table] ?? {}) as Record<string, Record<string, unknown>>).flatMap((row) => {
      const key = row?.[KEYS[table]];
      if (typeof key !== "string") return [];
      if (table === "drive_links" && driveUrl(String(row.url)) === null) return [];
      if (table === "trips" && !validYears(row.years).length) return [];
      return [{ table, key, row }];
    }),
  );
}
