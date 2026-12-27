import { useMemo, useState } from "react";
import { MapView } from "../components/MapView";
import { Failure } from "../components/Status";
import { loadSummaries } from "../lib/catalog";
import { todoList } from "../lib/personal";
import { usePersonal } from "../lib/store";
import { useAsync } from "../lib/useAsync";

const CENTER: [number, number] = [42, 14];

export function MapPage() {
  const { data, error, retry } = useAsync(loadSummaries, "summaries");
  const { data: personal } = usePersonal();
  const [mine, setMine] = useState(false);
  const visited = useMemo(() => new Set(Object.values(personal.visits).map((v) => v.destination_id)), [personal]);
  const todo = useMemo(() => new Set(todoList(personal).map((f) => f.destination_id)), [personal]);
  const points = useMemo(
    () => (data ?? []).filter((d) => visited.has(d.id) || todo.has(d.id) || (!mine && d.count > 0 && (d.type === "city" || d.type === "park"))).filter((d) => d.lat !== null && d.lon !== null)
      .map((d) => ({ id: d.id, name: d.name, lat: d.lat!, lon: d.lon!, color: visited.has(d.id) ? "#7fd08a" : todo.has(d.id) ? "#ff8f6b" : "#8fb0c4", to: `/d/${d.id}` })),
    [data, visited, todo, mine],
  );
  if (error) return <Failure error={error} retry={retry} />;
  return (
    <>
      <h1 className="mb-1 text-4xl">Mappa</h1>
      <p className="mb-4 text-soft">Tocca un punto per aprire la destinazione. In verde quelle visitate, in corallo quelle con cose da vedere, in azzurro le altre.</p>
      <button aria-pressed={mine} onClick={() => setMine(!mine)} className={`mb-4 h-11 rounded-full border px-5 ${mine ? "border-sage bg-sage font-semibold text-night" : "border-line hover:bg-raised"}`}>Solo le mie destinazioni</button>
      <MapView points={points} center={CENTER} zoom={3.2} cluster={!mine} className="h-[68vh]" />
    </>
  );
}
