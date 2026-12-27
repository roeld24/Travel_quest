import type { DestinationCard } from "./types";

const KEY = "recent-destinations";

export function recentDestinations(): DestinationCard[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}
export function rememberDestination(card: DestinationCard) {
  try {
    const others = recentDestinations().filter((d) => d.id !== card.id);
    localStorage.setItem(KEY, JSON.stringify([card, ...others].slice(0, 8)));
  } catch {
    // Senza spazio locale l'app funziona lo stesso.
  }
}
