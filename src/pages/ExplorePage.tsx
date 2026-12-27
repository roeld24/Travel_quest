import { useState } from "react";
import { DestinationGrid } from "../components/DestinationGrid";
import { Failure, Loading } from "../components/Status";
import { loadCountries } from "../lib/catalog";
import { flag } from "../lib/links";
import { matches, words } from "../lib/search";
import { useAsync } from "../lib/useAsync";

export function ExplorePage() {
  const { data, error, retry } = useAsync(loadCountries, "countries");
  const [text, setText] = useState("");
  if (error) return <Failure error={error} retry={retry} />;
  if (!data) return <Loading />;
  const found = data.filter((c) => matches(words(text), c.name)).sort((a, b) => a.name.localeCompare(b.name, "it"));
  const continents = [...new Set(found.map((c) => c.continent ?? "Altri territori"))].sort((a, b) => a.localeCompare(b, "it"));
  return (
    <>
      <h1 className="text-4xl">Esplora</h1>
      <input id="country-filter" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Filtra i Paesi" aria-label="Filtra i Paesi" className="mt-5 h-11 w-full max-w-sm rounded-xl border border-line bg-deep px-4 placeholder:text-soft" />
      {!found.length && <p className="py-10 text-soft">Nessun Paese con questo nome.</p>}
      {continents.map((continent) => (
        <section key={continent} className="mt-9">
          <h2 className="mb-4 text-2xl font-semibold">{continent}</h2>
          <DestinationGrid step={8} items={found.filter((c) => (c.continent ?? "Altri territori") === continent).map((c) => ({ id: c.id, name: `${flag(c.iso)} ${c.name}`.trim(), type: "country", img: c.image ?? undefined }))} />
        </section>
      ))}
    </>
  );
}
