import type { SourceRef } from "./types";

const page = (host: string, title: string) => `https://${host}/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`;
const HOSTS: Record<string, [string, string]> = {
  itwikivoyage: ["it.wikivoyage.org", "Wikivoyage in italiano"],
  enwikivoyage: ["en.wikivoyage.org", "Wikivoyage in inglese"],
  wikidata: ["www.wikidata.org", "Wikidata"],
};

export function sourceLink([source, title]: SourceRef | [string, string]): { url: string; label: string } | null {
  if (source === "openstreetmap") return { url: `https://www.openstreetmap.org/${title}`, label: "OpenStreetMap" };
  const host = HOSTS[source];
  return host ? { url: page(host[0], title), label: host[1] } : null;
}
export const photo = (file: string, width: number) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${width}`;
export const photoPage = (file: string) => page("commons.wikimedia.org", `File:${file}`);
export const mapsLink = ([lat, lon]: [number, number]) =>
  `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`;
/** I link delle guide sono scritti da altri: si accettano solo indirizzi web. */
export function safeUrl(url?: string): string | null {
  try {
    const parsed = new URL(url ?? "");
    return ["http:", "https:"].includes(parsed.protocol) ? parsed.href : null;
  } catch {
    return null;
  }
}
export const flag = (iso?: string | null) =>
  iso?.length === 2 ? String.fromCodePoint(...[...iso.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : "";
