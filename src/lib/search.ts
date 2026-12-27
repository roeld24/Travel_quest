import { loadPlaceHits, loadSummaries, loadTownHits, type PlaceHit, type TownHit } from "./catalog";
import type { Summary } from "./types";

/** Stesse regole di `normalized` nell'importazione, così gli indici combaciano. */
export function words(text: string): string[] {
  return text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").match(/[\p{L}\p{N}_]+/gu) ?? [];
}

export function bucket(word: string): string {
  return Array.from(word).slice(0, 3).map((c) => c.codePointAt(0)!.toString(16)).join("-");
}

/** Ogni parola cercata deve essere l'inizio di una parola del nome. */
export function matches(query: string[], text: string): boolean {
  const target = words(text);
  return query.every((q) => target.some((t) => t.startsWith(q)));
}

function destinationScore(query: string, item: Summary): number {
  const names = [item.name, item.alt ?? ""].map((n) => words(n).join(" "));
  const exact = names.includes(query) ? 1000 : names.some((n) => n.startsWith(query)) ? 100 : 0;
  return exact + item.links;
}

export interface SearchResults { destinations: Summary[]; towns: TownHit[]; places: { hit: PlaceHit; where?: Summary }[] }

export async function search(text: string): Promise<SearchResults> {
  const query = words(text);
  if (!query.length || query.join("").length < 2) return { destinations: [], towns: [], places: [] };
  const key = query.filter((w) => w.length > 2).sort((a, b) => b.length - a.length)[0];
  const [all, hits, townHits] = await Promise.all([loadSummaries(), key ? loadPlaceHits(bucket(key)) : [], key ? loadTownHits(bucket(key)) : []]);
  const joined = query.join(" ");
  const destinations = all
    .filter((d) => d.type !== "continent" && matches(query, `${d.name} ${d.alt ?? ""}`))
    .sort((a, b) => destinationScore(joined, b) - destinationScore(joined, a))
    .slice(0, 6);
  const found = hits.filter(([name, , , , , names]) => matches(query, `${name} ${names}`)).slice(0, 12);
  const byId = new Map(all.map((d) => [d.id, d]));
  // Le località senza guida sono tante: si mostrano solo se il nome inizia come il testo cercato.
  const towns = townHits.filter(([, name, ascii]) => [name, ascii].some((n) => words(n).join(" ").startsWith(joined))).slice(0, 4);
  return { destinations, towns, places: found.map((hit) => ({ hit, where: byId.get(hit[2]) })) };
}
