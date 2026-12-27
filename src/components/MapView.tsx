import type { GeoJSONSource, Map as LibreMap } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";

export interface MapPoint { id: string; name: string; lat: number; lon: number; color: string; to?: string }

const STYLE = "https://tiles.openfreemap.org/styles/dark";
const collection = (points: MapPoint[]) => ({
  type: "FeatureCollection" as const,
  features: points.map((p) => ({
    type: "Feature" as const,
    geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] },
    properties: { name: p.name, color: p.color, to: p.to ?? "" },
  })),
});

/** Mappa interattiva; la libreria si scarica solo quando serve. */
export function MapView({ points, center, zoom = 12, cluster = false, className }: { points: MapPoint[]; center: [lat: number, lon: number]; zoom?: number; cluster?: boolean; className: string }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LibreMap>(null);
  const latest = useRef(points);
  latest.current = points;
  const [failed, setFailed] = useState(false);
  const navigate = useNavigate();
  const [lat, lon] = center;

  useEffect(() => {
    let active = true;
    let instance: LibreMap | undefined;
    (async () => {
      const [library] = await Promise.all([import("maplibre-gl"), import("maplibre-gl/dist/maplibre-gl.css")]);
      if (!active || !box.current) return;
      // Senza questo indirizzo la mappa resta vuota: Vite non copia da solo il file del worker.
      library.setWorkerUrl(workerUrl);
      instance = new library.Map({ container: box.current, style: STYLE, center: [lon, lat], zoom, cooperativeGestures: !cluster });
      instance.addControl(new library.NavigationControl({ showCompass: false }));
      instance.on("load", () => {
        instance!.addSource("points", { type: "geojson", data: collection(latest.current), cluster, clusterRadius: 45, clusterMaxZoom: 9 });
        instance!.addLayer({ id: "points", type: "circle", source: "points", filter: ["!", ["has", "point_count"]], paint: { "circle-color": ["get", "color"], "circle-radius": 6, "circle-stroke-width": 1.5, "circle-stroke-color": "#0f1a19" } });
        if (cluster) {
          instance!.addLayer({ id: "clusters", type: "circle", source: "points", filter: ["has", "point_count"], paint: { "circle-color": "#8fb0c4", "circle-opacity": 0.85, "circle-radius": ["step", ["get", "point_count"], 13, 50, 18, 500, 25] } });
          instance!.addLayer({ id: "cluster-count", type: "symbol", source: "points", filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 12, "text-font": ["Noto Sans Regular"] }, paint: { "text-color": "#0f1a19" } });
          instance!.on("click", "clusters", async (event) => {
            const feature = event.features![0]!;
            const target = await (instance!.getSource("points") as GeoJSONSource).getClusterExpansionZoom(feature.properties.cluster_id);
            instance!.easeTo({ center: event.lngLat, zoom: target + 0.5 });
          });
        }
        instance!.on("click", "points", (event) => {
          const { name, to } = event.features![0]!.properties;
          const content = document.createElement(to ? "button" : "span");
          content.textContent = to ? `Apri ${name}` : name;
          content.className = "min-h-11 text-base font-semibold";
          if (to) content.onclick = () => navigate(to);
          new library.Popup({ closeButton: false, offset: 10 }).setLngLat(event.lngLat).setDOMContent(content).addTo(instance!);
        });
        for (const layer of cluster ? ["points", "clusters"] : ["points"]) {
          instance!.on("mouseenter", layer, () => (instance!.getCanvas().style.cursor = "pointer"));
          instance!.on("mouseleave", layer, () => (instance!.getCanvas().style.cursor = ""));
        }
        map.current = instance!;
      });
    })().catch(() => active && setFailed(true));
    return () => {
      active = false;
      map.current = null;
      instance?.remove();
    };
  }, [lat, lon, zoom, cluster, navigate]);

  useEffect(() => {
    (map.current?.getSource("points") as GeoJSONSource | undefined)?.setData(collection(points));
  }, [points]);

  if (failed) return <p className={`grid place-items-center rounded-2xl bg-deep p-6 text-soft ${className}`}>La mappa non è disponibile su questo dispositivo.</p>;
  return <div ref={box} className={`overflow-hidden rounded-2xl bg-deep ${className}`} />;
}
