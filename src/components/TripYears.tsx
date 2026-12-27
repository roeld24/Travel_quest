import { validYears } from "../lib/personal";
import { remove, save, usePersonal } from "../lib/store";

const NOW = new Date().getFullYear();
const CHOICES = Array.from({ length: NOW - 1939 }, (_, i) => NOW - i);
const times = (n: number) => (n === 1 ? "1 volta" : `${n} volte`);

/** Gli anni dei viaggi in una destinazione. Lo stesso anno si può aggiungere due volte. */
export function TripYears({ id, name, plain = false }: { id: string; name: string; plain?: boolean }) {
  const years = validYears(usePersonal().data.trips[id]?.years);
  const write = (next: number[]) =>
    next.length ? save("trips", { destination_id: id, destination_name: name, years: next.sort((a, b) => a - b) }) : remove("trips", id);
  const content = (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {years.map((year, i) => (
        <span key={`${year}-${i}`} className="flex h-11 items-center rounded-full bg-raised pl-4">
          {year}
          <button type="button" aria-label={`Togli ${year} da ${name}`} onClick={() => write(years.filter((_, n) => n !== i))} className="grid size-11 place-items-center rounded-full text-soft hover:text-ink">✕</button>
        </span>
      ))}
      <select id={`year-${id}`} aria-label={`Aggiungi un anno per ${name}`} value="" onChange={(e) => write([...years, Number(e.target.value)])} className="h-11 rounded-full border border-line bg-deep px-4">
        <option value="" disabled>Aggiungi anno</option>
        {CHOICES.map((year) => <option key={year} value={year}>{year}</option>)}
      </select>
      {years.length > 0 && <span className="text-soft">{times(years.length)}</span>}
    </div>
  );
  if (plain) return content;
  return (
    <section className="mt-8 rounded-2xl bg-deep p-5" aria-label="Anni dei viaggi">
      <h2 className="text-xl font-semibold">I tuoi viaggi: {name}</h2>
      {!years.length && <p className="mt-1 text-soft">Segna solo gli anni, vale per tutto quello che hai visto.</p>}
      {content}
    </section>
  );
}
