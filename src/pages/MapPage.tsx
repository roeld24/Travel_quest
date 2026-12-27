import { useMemo } from "react";
import { MapView } from "../components/MapView";
import { Failure } from "../components/Status";
import { loadSummaries } from "../lib/catalog";
import { useAsync } from "../lib/useAsync";

const CENTER: [number, number] = [42, 14];

export function MapPage() {
  const { data, error, retry } = useAsync(loadSummaries, "summaries");
  const points = useMemo(
    () => (data ?? []).filter((d) => d.lat !== null && d.lon !== null && d.count > 0 && (d.type === "city" || d.type === "park"))
      .map((d) => ({ id: d.id, name: d.name, lat: d.lat!, lon: d.lon!, color: d.type === "park" ? "#7fd08a" : "#ff8f6b", to: `/d/${d.id}` })),
    [data],
  );
  if (error) return <Failure error={error} retry={retry} />;
  return (
    <>
      <h1 className="mb-1 text-4xl">Mappa</h1>
      <p className="mb-4 text-soft">Tocca un punto per aprire la destinazione. Le città sono in corallo, i parchi e i siti in verde.</p>
      <MapView points={points} center={CENTER} zoom={3.2} cluster className="h-[68vh]" />
    </>
  );
}
