import { useState } from "react";
import type { Visit } from "../lib/personal";
import { save } from "../lib/store";

export function Stars({ value }: { value: number }) {
  return <span role="img" aria-label={`${value} su 5`} className="text-coral">{"★".repeat(value)}<span className="text-line">{"★".repeat(5 - value)}</span></span>;
}

export function VisitForm({ visit }: { visit: Visit }) {
  const [draft, setDraft] = useState(visit);
  const [saved, setSaved] = useState(false);
  const change = (part: Partial<Visit>) => { setDraft({ ...draft, ...part }); setSaved(false); };
  const field = "mt-1 w-full rounded-xl border border-line bg-night px-3 py-2.5";
  return (
    <form
      className="mt-6 rounded-2xl bg-deep p-5"
      onSubmit={(event) => {
        event.preventDefault();
        save("visits", { ...draft, comment: draft.comment?.trim() || null, notes: draft.notes?.trim() || null });
        setSaved(true);
      }}
    >
      <h2 className="text-xl font-semibold">La tua visita</h2>
      <div className="mt-4 flex flex-wrap gap-x-8 gap-y-4">
        <label className="block">Data<input id="visit-date" type="date" value={draft.visited_on ?? ""} onChange={(e) => change({ visited_on: e.target.value || null })} className={field} /></label>
        <fieldset>
          <legend>Voto</legend>
          <div className="mt-1 flex">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-label={n === 1 ? "1 stella" : `${n} stelle`} aria-pressed={draft.rating === n} onClick={() => change({ rating: draft.rating === n ? null : n })} className={`size-11 text-3xl leading-none ${(draft.rating ?? 0) >= n ? "text-coral" : "text-line"}`}>★</button>
            ))}
          </div>
        </fieldset>
      </div>
      <label className="mt-4 block">Commento<textarea id="visit-comment" rows={3} value={draft.comment ?? ""} onChange={(e) => change({ comment: e.target.value })} className={field} /></label>
      <label className="mt-4 block">Note<textarea id="visit-notes" rows={2} value={draft.notes ?? ""} onChange={(e) => change({ notes: e.target.value })} className={field} /></label>
      <div className="mt-4 flex items-center gap-4">
        <button className="h-11 rounded-full bg-sage px-6 font-semibold text-night">Salva</button>
        <span role="status" className="text-soft">{saved && "Visita salvata"}</span>
      </div>
    </form>
  );
}
