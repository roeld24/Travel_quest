import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { DestinationGrid } from "../components/DestinationGrid";
import { loadMeta, loadSummaries } from "../lib/catalog";
import { recentDestinations } from "../lib/recent";
import { useProgress } from "../lib/details";
import { todoList, visitedDestinations } from "../lib/personal";
import { usePersonal } from "../lib/store";
import { useAsync } from "../lib/useAsync";

const number = new Intl.NumberFormat("it-IT");

function Stats() {
  const { data } = usePersonal();
  const visits = useMemo(() => Object.values(data.visits), [data.visits]);
  const todo = todoList(data).length;
  const reached = useProgress(useMemo(() => visitedDestinations(data), [data]));
  if (!visits.length && !todo && !Object.keys(data.trips).length) return <p className="mt-8 text-lg text-soft">Tocca il cuore su un luogo per metterlo nella Bucket List, o la spunta se l'hai già visitato. I tuoi progressi compariranno qui.</p>;
  const percent = Math.round((100 * visits.length) / (visits.length + todo || 1));
  const figures: [string, number | string, string][] = [
    ["Paesi visitati", reached?.countries.size ?? "…", "/visitati"], ["Regioni esplorate", reached?.regions.size ?? "…", "/visitati"],
    ["Città visitate", reached?.cities.size ?? "…", "/visitati"], ["Attività completate", visits.length, "/visitati"], ["Da fare", todo, "/bucket-list"], ["Completamento", `${percent}%`, "/bucket-list"],
  ];
  return (
    <section className="mt-10" aria-label="I tuoi progressi">
      <h2 className="mb-4 text-2xl font-semibold">I tuoi progressi</h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {figures.map(([label, value, to]) => <li key={label}><Link to={to} className="block rounded-xl bg-deep p-4 hover:bg-raised"><span className="display block text-4xl text-sage">{value}</span><span className="text-soft">{label}</span></Link></li>)}
      </ul>
    </section>
  );
}

export function HomePage() {
  const meta = useAsync(loadMeta, "meta");
  const navigate = useNavigate();
  const [recent] = useState(recentDestinations);
  const [failed, setFailed] = useState(false);

  /** Sceglie tra le città con abbastanza cose da fare per una visita. */
  async function surprise() {
    setFailed(false);
    try {
      const cities = (await loadSummaries()).filter((d) => d.type === "city" && d.count >= 15);
      navigate(`/d/${cities[Math.floor(Math.random() * cities.length)]!.id}`);
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      <section className="relative overflow-hidden rounded-3xl bg-raised px-6 py-12 sm:px-12 sm:py-16">
        <svg viewBox="0 0 400 400" aria-hidden="true" className="absolute -right-24 -bottom-28 w-80 text-sage/35 sm:right-0 sm:w-[26rem]" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="200" cy="200" r="180" /><ellipse cx="200" cy="200" rx="120" ry="180" /><ellipse cx="200" cy="200" rx="50" ry="180" />
          <path d="M20 200h360M44 110h312M44 290h312" /><path d="M90 270q70-160 200-120" stroke="#ff8f6b" strokeWidth="4" strokeDasharray="2 10" strokeLinecap="round" /><circle cx="90" cy="270" r="7" fill="#ff8f6b" stroke="none" /><circle cx="290" cy="150" r="7" fill="#ff8f6b" stroke="none" />
        </svg>
        <div className="relative max-w-xl">
          <h1 className="text-4xl leading-tight sm:text-5xl">Dove vuoi andare?</h1>
          <p className="mt-4 text-lg text-soft">
            {meta.data ? `${number.format(meta.data.places)} luoghi ed esperienze in ${number.format(meta.data.destinations)} destinazioni, già pronti da esplorare.` : "Luoghi ed esperienze in tutto il mondo, già pronti da esplorare."}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/esplora" className="grid h-12 place-items-center rounded-full bg-sage px-6 font-semibold text-night">Esplora i Paesi</Link>
            <button onClick={surprise} className="h-12 rounded-full border border-line bg-raised px-6 font-semibold hover:bg-deep">Sorprendimi</button>
          </div>
          {failed && <p role="alert" className="mt-3">Il catalogo non si è caricato. Riprova tra poco.</p>}
        </div>
      </section>
      <Stats />
      {recent.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-2xl font-semibold">Ultime destinazioni esplorate</h2>
          <DestinationGrid items={recent} />
        </section>
      )}
      {meta.data && (
        <section className="mt-10">
          <h2 className="mb-4 text-2xl font-semibold">Città da cui partire</h2>
          <DestinationGrid items={meta.data.featured} />
        </section>
      )}
    </>
  );
}
