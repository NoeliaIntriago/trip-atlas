"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { GeoJSONSource, Map as MlMap } from "maplibre-gl";
import { env } from "@/lib/env";
import { journeyLegs } from "@/lib/geo";
import { arc, arcPath, splitRoute } from "@/lib/route";
import type { Home } from "@/lib/types";
import { darkMapStyle } from "@/lib/dark-map-style";
import { pageIsDark } from "@/lib/theme";

export type MapStop = {
  tripId: string;
  title: string;
  place: string;
  lat: number;
  lng: number;
  /** A place of an excursion: hollow pin, reached by a dashed loop from its base. */
  excursion_id?: string | null;
};
export type MapTrip = { id: string; title: string; stops: MapStop[]; from_home?: boolean };

type Props = {
  trips: MapTrip[];
  /** Called with the trip id when a pin is clicked; pins look clickable only when given. */
  onTripClick?: (tripId: string) => void;
  className?: string;
  /** Your home: drawn as a blue dot, with dashed lines to and from trips that left from it. */
  home?: Home | null;
};

const PIN = "#e63946";
/** Navy on the light map, light blue on the dark one (same as the page's accent). */
const ROUTE = { light: "#1f3a6e", dark: "#8fb0ec" };

/** Follows the page theme: a saved choice on <html data-theme>, or the device setting. */
function subscribeTheme(onChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onChange);
  const watch = new MutationObserver(onChange);
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => {
    media.removeEventListener("change", onChange);
    watch.disconnect();
  };
}
/** null until the page has loaded in the browser, so the map is built once, in the right theme. */
function useDarkPage(): boolean | null {
  return useSyncExternalStore(subscribeTheme, pageIsDark, () => null);
}

const line = (coordinates: [number, number][], properties = {}): GeoJSON.Feature => ({
  type: "Feature",
  geometry: { type: "LineString", coordinates },
  properties,
});

function toGeoJSON(trips: MapTrip[], home: Home | null) {
  const stops: GeoJSON.Feature[] = [];
  const routes: GeoJSON.Feature[] = [];
  const loops: GeoJSON.Feature[] = [];
  for (const t of trips) {
    t.stops.forEach((s, i) =>
      stops.push({
        type: "Feature",
        geometry: { type: "Point", coordinates: [s.lng, s.lat] },
        properties: { tripId: t.id, title: t.title, place: s.place, first: i === 0, side: !!s.excursion_id },
      }),
    );
    // Curved, not ruler-straight: each leg bows a little, like a route drawn by hand.
    const { main, loops: out } = splitRoute(t.stops);
    if (main.length > 1) routes.push(line(arcPath(main), { tripId: t.id }));
    for (const l of out) loops.push(line(arcPath([l.base, ...l.stops, l.base], 0.3), { tripId: t.id }));
  }
  // Dashed lines outside each trip's route: from home and back, or from the previous trip's end.
  const journey = journeyLegs(trips, home).map(([a, b]) => line(arc(a, b, 0.12)));
  const showHome = home && trips.some((t) => t.stops.length && t.from_home !== false);
  return {
    stops: { type: "FeatureCollection", features: stops } as GeoJSON.FeatureCollection,
    routes: { type: "FeatureCollection", features: routes } as GeoJSON.FeatureCollection,
    loops: { type: "FeatureCollection", features: loops } as GeoJSON.FeatureCollection,
    journey: { type: "FeatureCollection", features: journey } as GeoJSON.FeatureCollection,
    home: {
      type: "FeatureCollection",
      features: showHome
        ? [{ type: "Feature", geometry: { type: "Point", coordinates: [home.lng, home.lat] }, properties: {} }]
        : [],
    } as GeoJSON.FeatureCollection,
  };
}

export function flashCard(tripId: string) {
  const el = document.getElementById(`trip-${tripId}`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add("ring-3", "ring-accent");
  setTimeout(() => el.classList.remove("ring-3", "ring-accent"), 1600);
}

export function AtlasMap({ trips, onTripClick, className = "h-[clamp(300px,48vw,540px)]", home = null }: Props) {
  const t = useTranslations("atlas");
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const dark = useDarkPage();
  const clickable = Boolean(onTripClick);
  // The map's click handler is set up once; it reads the latest callback from here.
  const onTripRef = useRef(onTripClick);
  useEffect(() => {
    onTripRef.current = onTripClick;
  });
  const data = toGeoJSON(trips, home);
  const key = JSON.stringify(data);

  // create the map, again only when the theme changes
  useEffect(() => {
    if (dark === null) return;
    let cancelled = false;
    let map: MlMap | null = null;
    (async () => {
      try {
        const [ml, style] = await Promise.all([import("maplibre-gl"), dark ? darkMapStyle() : env.mapStyle]);
        if (cancelled || !box.current) return;
        // served from public/ by scripts/copy-maplibre-worker.mjs
        ml.setWorkerUrl(`${window.location.origin}/maplibre/maplibre-gl-worker.mjs?v=${ml.getVersion()}`);
        map = new ml.Map({
          container: box.current,
          style,
          center: [10, 25],
          zoom: 1.2,
          attributionControl: { compact: true },
          cooperativeGestures: true,
        });
        map.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
        const popup = new ml.Popup({ closeButton: false, closeOnClick: false, offset: 10 });

        map.on("load", () => {
          if (!map) return;
          const d = toGeoJSON([], null);
          map.addSource("journey", { type: "geojson", data: d.journey });
          map.addSource("routes", { type: "geojson", data: d.routes });
          map.addSource("loops", { type: "geojson", data: d.loops });
          map.addSource("stops", { type: "geojson", data: d.stops });
          map.addSource("home", { type: "geojson", data: d.home });
          map.addLayer({
            id: "journey",
            type: "line",
            source: "journey",
            paint: {
              "line-color": dark ? ROUTE.dark : ROUTE.light,
              "line-width": 1.5,
              "line-opacity": 0.45,
              "line-dasharray": [2, 3],
            },
          });
          map.addLayer({
            id: "routes",
            type: "line",
            source: "routes",
            layout: { "line-cap": "round", "line-join": "round" },
            paint: { "line-color": dark ? ROUTE.dark : ROUTE.light, "line-width": 3 },
          });
          map.addLayer({
            id: "loops",
            type: "line",
            source: "loops",
            layout: { "line-cap": "round", "line-join": "round" },
            paint: { "line-color": dark ? ROUTE.dark : ROUTE.light, "line-width": 2.5, "line-dasharray": [2, 1.6] },
          });
          map.addLayer({
            id: "home",
            type: "circle",
            source: "home",
            paint: {
              "circle-color": dark ? ROUTE.dark : ROUTE.light,
              "circle-radius": 6,
              "circle-stroke-color": "#ffffff",
              "circle-stroke-width": 2,
            },
          });
          map.addLayer({
            id: "stops",
            type: "circle",
            source: "stops",
            paint: {
              // Excursion places are hollow: white inside, red ring.
              "circle-color": ["case", ["get", "side"], "#ffffff", PIN],
              "circle-radius": ["case", ["get", "first"], 7, ["get", "side"], 4.5, 5],
              "circle-stroke-color": ["case", ["get", "side"], PIN, "#ffffff"],
              "circle-stroke-width": ["case", ["get", "side"], 2.5, 2],
            },
          });
          mapRef.current = map;
          setReady(true);
        });

        map.on("mouseenter", "stops", (e) => {
          if (!map) return;
          map.getCanvas().style.cursor = clickable ? "pointer" : "";
          const f = e.features?.[0];
          if (!f || f.geometry.type !== "Point") return;
          const el = document.createElement("div");
          el.className = "text-sm text-[#111418]";
          const b = document.createElement("strong");
          b.textContent = String(f.properties?.place ?? "");
          const s = document.createElement("div");
          s.textContent = String(f.properties?.title ?? "");
          el.append(b, s);
          popup
            .setLngLat(f.geometry.coordinates as [number, number])
            .setDOMContent(el)
            .addTo(map);
        });
        map.on("mouseleave", "stops", () => {
          if (map) map.getCanvas().style.cursor = "";
          popup.remove();
        });
        if (clickable) {
          map.on("click", "stops", (e) => {
            const id = e.features?.[0]?.properties?.tripId;
            if (typeof id === "string") onTripRef.current?.(id);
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
  }, [clickable, dark]);

  // push data whenever trips change, then fit the view to them
  useEffect(() => {
    const apply = (map: MlMap) => {
      const d = JSON.parse(key) as ReturnType<typeof toGeoJSON>;
      (map.getSource("journey") as GeoJSONSource | undefined)?.setData(d.journey);
      (map.getSource("routes") as GeoJSONSource | undefined)?.setData(d.routes);
      (map.getSource("loops") as GeoJSONSource | undefined)?.setData(d.loops);
      (map.getSource("stops") as GeoJSONSource | undefined)?.setData(d.stops);
      (map.getSource("home") as GeoJSONSource | undefined)?.setData(d.home);
      const pts = [...d.stops.features, ...d.home.features].map((f) => (f.geometry as GeoJSON.Point).coordinates);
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
      <div className={`${className} grid place-items-center bg-mist p-6 text-center text-soft`}>{t("mapFailed")}</div>
    );
  }
  return <div ref={box} className={`${className} bg-mist`} role="region" aria-label={t("mapLabel")} />;
}
