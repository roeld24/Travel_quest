export type Position = [lat: number, lon: number];
export type DestinationType = "continent" | "country" | "region" | "city" | "park";
export type SourceRef = [source: string, page: string, revision: string | null];

export interface Place {
  id: string;
  name: string;
  cat: string[];
  desc?: string;
  lang?: string;
  pos?: Position;
  img?: string;
  wiki?: string;
  imp?: number;
  addr?: string;
  dir?: string;
  hours?: string;
  price?: string;
  url?: string;
  /** Destinazione da cui proviene, se il luogo è di una località vicina. */
  near?: string;
  /** Nome di quella destinazione. */
  from?: string;
  /** Aggiunto a mano: vive nei dati personali e non nel catalogo. */
  custom?: boolean;
  src: SourceRef[];
}

export interface DestinationCard {
  id: string;
  name: string;
  type: DestinationType;
  img?: string;
  n?: number;
}

export interface Destination {
  id: string;
  type: DestinationType;
  name: string;
  alt?: string;
  position?: Position;
  description?: string;
  lang?: string;
  image?: string;
  wikipedia?: string;
  iso?: string;
  guides?: [string, string][];
  trail: [id: string, name: string][];
  children: DestinationCard[];
  top: DestinationCard[];
  places: Place[];
  /** Senza guida propria: i luoghi vengono dalle destinazioni vicine. */
  town?: boolean;
}

export interface Country {
  id: string;
  name: string;
  iso: string | null;
  image: string | null;
  pos: Position | null;
  continent: string | null;
  cities: number;
}

export interface Summary {
  id: string;
  name: string;
  alt: string | null;
  type: DestinationType;
  iso: string | null;
  parent: string | null;
  lat: number | null;
  lon: number | null;
  count: number;
  links: number;
}

export interface Meta { built: string; destinations: number; places: number; featured: DestinationCard[] }
