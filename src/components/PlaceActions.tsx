import { placeRef, statusOf } from "../lib/personal";
import { personalData, remove, save, usePersonal } from "../lib/store";

export const today = () => {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
};

type Ref = ReturnType<typeof placeRef>;
export function toggleFavorite(ref: Ref) {
  if (personalData().favorites[ref.place_key]) remove("favorites", ref.place_key);
  else save("favorites", { ...ref, priority: 2, created_at: new Date().toISOString() });
}
export function markVisited(ref: Ref) {
  save("visits", { ...ref, visited_on: today(), rating: null, comment: null, notes: null, created_at: new Date().toISOString() });
}
const pick = ({ place_key, destination_id, place_id, place_name, destination_name }: Ref): Ref => ({ place_key, destination_id, place_id, place_name, destination_name });

const HEART = "M12 20.5S3.5 15.6 3.5 9.4A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.8c0 6.2-8.5 11.1-8.5 11.1z";

/** Pulsanti «Da vedere» e «Visitato». Compatti sulle card, estesi nella scheda. */
export function PlaceActions({ place, compact = false }: { place: Ref; compact?: boolean }) {
  const { data } = usePersonal();
  const favorite = !!data.favorites[place.place_key];
  const visited = statusOf(data, place.place_key) === "visited";
  const base = `flex items-center justify-center gap-2 rounded-full border font-semibold transition-colors ${compact ? "size-11" : "h-12 px-5"}`;
  const off = compact ? "border-white/25 bg-night/80 text-ink hover:bg-raised" : "border-line hover:bg-raised";
  function toggleVisited() {
    const visit = data.visits[place.place_key];
    if (!visit) return markVisited(pick(place));
    const written = visit.comment || visit.notes || visit.rating;
    if (!written || confirm("Vuoi togliere la visita? Voto, commento e note verranno cancellati.")) remove("visits", place.place_key);
  }
  return (
    <div className="flex gap-2">
      <button type="button" aria-pressed={favorite} aria-label={`Da vedere: ${place.place_name}`} title="Da vedere" onClick={() => toggleFavorite(pick(place))} className={`${base} ${favorite ? "border-coral bg-coral text-night" : off}`}>
        <svg viewBox="0 0 24 24" className="size-5" fill={favorite ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><path d={HEART} /></svg>
        {!compact && "Da vedere"}
      </button>
      <button type="button" aria-pressed={visited} aria-label={`Visitato: ${place.place_name}`} title="Visitato" onClick={toggleVisited} className={`${base} ${visited ? "border-sage bg-sage text-night" : off}`}>
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.6 4.6L19.5 7" /></svg>
        {!compact && "Visitato"}
      </button>
    </div>
  );
}
