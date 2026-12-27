import type { Position } from "./types";

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Distanza in metri tra due posizioni. */
export function distance(a: Position, b: Position): number {
  const [lat1, lon1, lat2, lon2] = [a[0], a[1], b[0], b[1]].map(radians) as [number, number, number, number];
  const h = Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(h));
}
