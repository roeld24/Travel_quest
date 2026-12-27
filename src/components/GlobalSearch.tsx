import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { categoryLabel } from "../lib/categories";
import { flag } from "../lib/links";
import { search, type SearchResults } from "../lib/search";

const TYPES: Record<string, string> = { country: "Paese", region: "Regione", city: "Città", park: "Area naturale o sito" };

export function GlobalSearch() {
  const [text, setText] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => { setText(""); }, [pathname]);
  useEffect(() => {
    setFailed(false);
    if (text.trim().length < 2) {
      setResults(null);
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      search(text).then((r) => active && setResults(r), () => active && setFailed(true));
    }, 180);
    return () => { active = false; clearTimeout(timer); };
  }, [text]);

  /** Frecce per scorrere i risultati, Esc per chiudere. */
  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") return setText("");
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const items = [...box.current!.querySelectorAll<HTMLElement>("input, a")];
    const next = items[items.indexOf(document.activeElement as HTMLElement) + (event.key === "ArrowDown" ? 1 : -1)];
    if (next) { event.preventDefault(); next.focus(); }
  }

  const empty = results && !results.destinations.length && !results.towns.length && !results.places.length;
  const row = "flex min-h-12 items-center justify-between gap-4 rounded-lg px-3 py-2 hover:bg-raised focus-visible:bg-raised";
  return (
    <div ref={box} className="relative mx-auto max-w-6xl" onKeyDown={onKeyDown} role="search">
      <input
        id="global-search"
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Cerca un Paese, una città o un luogo"
        aria-label="Cerca un Paese, una città o un luogo"
        autoComplete="off"
        className="h-12 w-full rounded-xl border border-line bg-deep px-4 placeholder:text-soft"
      />
      {text.trim().length >= 2 && (
        <div className="absolute inset-x-0 top-14 max-h-[70vh] overflow-y-auto rounded-xl border border-line bg-deep p-2 shadow-2xl shadow-black/50">
          {failed && <p className="p-3 text-soft">La ricerca non è riuscita. Controlla la connessione e riprova.</p>}
          {!failed && !results && <p className="p-3 text-soft">Ricerca in corso…</p>}
          {!failed && empty && <p className="p-3 text-soft">Nessun risultato. Prova con un nome più breve.</p>}
          {results?.destinations.map((d) => (
            <Link key={d.id} to={`/d/${d.id}`} className={row}>
              <span className="font-semibold">{flag(d.iso)} {d.name}</span>
              <span className="shrink-0 text-sm text-soft">{TYPES[d.type]}</span>
            </Link>
          ))}
          {results?.towns.map(([id, name, , iso]) => (
            <Link key={id} to={`/d/${id}`} className={row}>
              <span className="font-semibold">{flag(iso)} {name}</span>
              <span className="shrink-0 text-sm text-soft">Località</span>
            </Link>
          ))}
          {results?.places.map(({ hit, where }) => (
            <Link key={hit[2] + hit[1]} to={`/d/${hit[2]}/${hit[1]}`} className={row}>
              <span>{hit[0]} <span className="text-soft">{where && `(${where.name})`}</span></span>
              <span className="shrink-0 text-sm text-soft">{categoryLabel(hit[3])}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
