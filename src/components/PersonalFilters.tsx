import { useState } from "react";
import { categoryLabel } from "../lib/categories";
import type { Detailed } from "../lib/details";
import { matches, words } from "../lib/search";

type Saved = { place_key: string };
const select = "h-11 max-w-full min-w-0 rounded-xl border border-line bg-deep px-3";

/** Ricerca e filtri comuni a Bucket List, Visitati e Ricordi. */
export function usePersonalFilters<T extends Saved>(items: Detailed<T>[], years?: (row: T) => string[]) {
  const [text, setText] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState("");
  const [when, setWhen] = useState("");
  const unique = (values: (string | null | undefined)[]) => [...new Set(values.filter((v) => !!v) as string[])].sort((a, b) => a.localeCompare(b, "it"));
  const found = items.filter((i) =>
    (!country || i.country === country) && (!city || i.city === city) && (!category || i.place.cat.includes(category)) &&
    (!when || years?.(i.row).includes(when)) && matches(words(text), `${i.place.name} ${i.city} ${i.country ?? ""}`));
  const choice = (label: string, value: string, set: (v: string) => void, options: string[], name = (v: string) => v) =>
    (options.length > 1 || value) && <select id={`filter-${label}`} aria-label={label} value={value} onChange={(e) => set(e.target.value)} className={select}><option value="">{label}</option>{options.map((o) => <option key={o} value={o}>{name(o)}</option>)}</select>;
  const controls = (
    <div className="my-5 flex flex-wrap gap-3">
      <input id="personal-search" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Cerca" aria-label="Cerca nella lista" className="h-11 min-w-0 flex-1 basis-44 rounded-xl border border-line bg-deep px-4 placeholder:text-soft" />
      {years && choice("Tutti gli anni", when, setWhen, unique(items.flatMap((i) => years(i.row))).reverse())}
      {choice("Tutti i Paesi", country, (v) => { setCountry(v); setCity(""); }, unique(items.map((i) => i.country)))}
      {choice("Tutte le città", city, setCity, unique(items.filter((i) => !country || i.country === country).map((i) => i.city)))}
      {choice("Tutte le categorie", category, setCategory, unique(items.flatMap((i) => i.place.cat)), categoryLabel)}
    </div>
  );
  return { found, controls, filtered: !!(text || country || city || category || when) };
}
