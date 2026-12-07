"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MlMap } from "maplibre-gl";
import { env } from "@/lib/env";

export type MapStop = { tripId: string; title: string; place: string; lat: number; lng: number };
export type MapTrip = { id: string; title: string; stops: MapStop[] };

type Props = {
  trips: MapTrip[];
  /** Scroll to the trip card with id `trip-<id>` when a pin is clicked. */
  linkToCards?: boolean;
  className?: string;
};

const PIN = "#ff5a4e";

function toGeoJSON(trips: MapTrip[]) {
  const stops: GeoJSON.Feature[] = [];
  const routes: GeoJSON.Feature[] = [];
  const journey: number[][] = [];
  for (const t of trips) {
    t.stops.forEach((s, i) =>
      stops.push({
        type: "Feature",
        geometry: { type: "Point", coordinates: [s.lng, s.lat] },
        properties: { tripId: t.id, title: t.title, place: s.place, first: i === 0 },
      }),
    );
    if (t.stops.length > 1) {
      routes.push({
        type: "Feature",
        geometry: { type: "LineString", coordinates: t.stops.map((s) => [s.lng, s.lat]) },
        properties: { tripId: t.id },
      });
    }
    // the dashed "life journey" line joins the end of one trip to the start of the next
    if (t.stops.length) {
      journey.push([t.stops[0].lng, t.stops[0].lat]);
      if (t.stops.length > 1) journey.push([t.stops.at(-1)!.lng, t.stops.at(-1)!.lat]);
    }
  }
  return {
    stops: { type: "FeatureCollection", features: stops } as GeoJSON.FeatureCollection,
    routes: { type: "FeatureCollection", features: routes } as GeoJSON.FeatureCollection,
    journey: {
      type: "FeatureCollection",
      features:
        journey.length > 1
          ? [{ type: "Feature", geometry: { type: "LineString", coordinates: journey }, properties: {} }]
          : [],
    } as GeoJSON.FeatureCollection,
  };
}

export function flashCard(tripId: string) {
  const el = document.getElementById(`trip-${tripId}`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add("ring-3", "ring-pin");
  setTimeout(() => el.classList.remove("ring-3", "ring-pin"), 1600);
}

export function AtlasMap({ trips, linkToCards = false, className = "h-[clamp(300px,48vw,540px)]" }: Props) {
  const t = useTranslations("atlas");
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const data = toGeoJSON(trips);
  const key = JSON.stringify(data);

  // create the map once
  useEffect(() => {
    let cancelled = false;
    let map: MlMap | null = null;
    (async () => {
      try {
        const ml = await import("maplibre-gl");
        if (cancelled || !box.current) return;
        // served from public/ by scripts/copy-maplibre-worker.mjs
        ml.setWorkerUrl(`${window.location.origin}/maplibre/maplibre-gl-worker.mjs?v=${ml.getVersion()}`);
        const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        map = new ml.Map({
          container: box.current,
          style: dark ? env.mapStyleDark : env.mapStyle,
          center: [10, 25],
          zoom: 1.2,
          attributionControl: { compact: true },
          cooperativeGestures: true,
        });
        map.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
        const popup = new ml.Popup({ closeButton: false, closeOnClick: false, offset: 10 });

        map.on("load", () => {
          if (!map) return;
          const d = toGeoJSON([]);
          map.addSource("journey", { type: "geojson", data: d.journey });
          map.addSource("routes", { type: "geojson", data: d.routes });
          map.addSource("stops", { type: "geojson", data: d.stops });
          map.addLayer({
            id: "journey",
            type: "line",
            source: "journey",
            paint: { "line-color": PIN, "line-width": 1.5, "line-opacity": 0.45, "line-dasharray": [2, 3] },
          });
          map.addLayer({
            id: "routes",
            type: "line",
            source: "routes",
            layout: { "line-cap": "round", "line-join": "round" },
            paint: { "line-color": PIN, "line-width": 3 },
          });
          map.addLayer({
            id: "stops",
            type: "circle",
            source: "stops",
            paint: {
              "circle-color": PIN,
              "circle-radius": ["case", ["get", "first"], 7, 5],
              "circle-stroke-color": "#ffffff",
              "circle-stroke-width": 2,
            },
          });
          mapRef.current = map;
          setReady(true);
        });

        map.on("mouseenter", "stops", (e) => {
          if (!map) return;
          map.getCanvas().style.cursor = linkToCards ? "pointer" : "";
          const f = e.features?.[0];
          if (!f || f.geometry.type !== "Point") return;
          const el = document.createElement("div");
          el.className = "text-sm text-[#14222a]";
          const b = document.createElement("strong");
          b.textContent = String(f.properties?.place ?? "");
          const s = document.createElement("div");
          s.textContent = String(f.properties?.title ?? "");
          el.append(b, s);
          popup.setLngLat(f.geometry.coordinates as [number, number]).setDOMContent(el).addTo(map);
        });
        map.on("mouseleave", "stops", () => {
          if (map) map.getCanvas().style.cursor = "";
          popup.remove();
        });
        if (linkToCards) {
          map.on("click", "stops", (e) => {
            const id = e.features?.[0]?.properties?.tripId;
            if (typeof id === "string") flashCard(id);
          });
        }
        map.on("error", (e) => console.warn("map:", e.error?.message));
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      mapRef.current = null;
      setReady(false);
      map?.remove();
    };
  }, [linkToCards]);

  // push data whenever trips change, then fit the view to them
  useEffect(() => {
    const apply = (map: MlMap) => {
      const d = JSON.parse(key) as ReturnType<typeof toGeoJSON>;
      (map.getSource("journey") as GeoJSONSource | undefined)?.setData(d.journey);
      (map.getSource("routes") as GeoJSONSource | undefined)?.setData(d.routes);
      (map.getSource("stops") as GeoJSONSource | undefined)?.setData(d.stops);
      const pts = d.stops.features.map((f) => (f.geometry as GeoJSON.Point).coordinates);
      if (!pts.length) return;
      const lngs = pts.map((p) => p[0]);
      const lats = pts.map((p) => p[1]);
      map.fitBounds(
        [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
        ],
        { padding: 60, maxZoom: 8, duration: 0 },
      );
    };
    if (ready && mapRef.current) apply(mapRef.current);
  }, [key, ready]);

  if (failed) {
    return (
      <div className={`${className} grid place-items-center bg-sea p-6 text-center text-white`}>
        {t("mapFailed")}
      </div>
    );
  }
  return <div ref={box} className={`${className} bg-sea`} role="region" aria-label={t("mapLabel")} />;
}
