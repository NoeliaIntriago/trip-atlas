"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ExpressionSpecification, GeoJSONSource, Map as MlMap } from "maplibre-gl";
import { colors } from "@/lib/colors";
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
/** A place on "Por visitar": a hollow pin with an accent ring, not part of any route. */
export type MapWish = { id: string; place: string; note: string | null; lat: number; lng: number };

type Props = {
  trips: MapTrip[];
  /** Called with the trip id when a pin is clicked; pins look clickable only when given. */
  onTripClick?: (tripId: string) => void;
  className?: string;
  /** Your home: drawn as a blue dot, with dashed lines to and from trips that left from it. */
  home?: Home | null;
  /** A trip to bring forward, the others faded (its postcard is hovered). */
  focus?: string | null;
  /** Called with the trip under the pointer on the map (null when none). */
  onTripHover?: (tripId: string | null) => void;
  /** "Por visitar" places, drawn as hollow pins. */
  wishes?: MapWish[];
  /** Fit the view to the wishes too (on the "Por visitar" page); the atlas fits trips only. */
  fitWishes?: boolean;
  /** Trips as pins only: no routes, loops or dashed lines between trips. */
  pinsOnly?: boolean;
};

const PIN = colors.pin;
/** Navy on the light map, light blue on the dark one (same as the page's primary). */
const ROUTE = colors.primary;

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

function toGeoJSON(trips: MapTrip[], home: Home | null, wishes: MapWish[] = [], pinsOnly = false) {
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
    if (pinsOnly) continue;
    const { main, loops: out } = splitRoute(t.stops);
    if (main.length > 1) routes.push(line(arcPath(main), { tripId: t.id }));
    for (const l of out) loops.push(line(arcPath([l.base, ...l.stops, l.base], 0.3), { tripId: t.id }));
  }
  // Dashed lines outside each trip's route: from home and back, or from the previous trip's end.
  const journey = pinsOnly ? [] : journeyLegs(trips, home).map(([a, b]) => line(arc(a, b, 0.12)));
  const showHome = home && !pinsOnly && trips.some((t) => t.stops.length && t.from_home !== false);
  return {
    stops: { type: "FeatureCollection", features: stops } as GeoJSON.FeatureCollection,
    routes: { type: "FeatureCollection", features: routes } as GeoJSON.FeatureCollection,
    loops: { type: "FeatureCollection", features: loops } as GeoJSON.FeatureCollection,
    journey: { type: "FeatureCollection", features: journey } as GeoJSON.FeatureCollection,
    wishes: {
      type: "FeatureCollection",
      features: wishes.map((w) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [w.lng, w.lat] },
        properties: { id: w.id, place: w.place, note: w.note ?? "" },
      })),
    } as GeoJSON.FeatureCollection,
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
  el.classList.add("ring-3", "ring-primary");
  setTimeout(() => el.classList.remove("ring-3", "ring-primary"), 1600);
}

export function AtlasMap({
  trips,
  onTripClick,
  className = "h-[clamp(300px,48vw,540px)]",
  home = null,
  focus = null,
  onTripHover,
  wishes = [],
  fitWishes = false,
  pinsOnly = false,
}: Props) {
  const t = useTranslations("atlas");
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const dark = useDarkPage();
  const clickable = Boolean(onTripClick);
  // The map's click handler is set up once; it reads the latest callback from here.
  const onTripRef = useRef(onTripClick);
  const onHoverRef = useRef(onTripHover);
  // Shown under a wish's name when it has no note.
  const wishLabelRef = useRef(t("wishPin"));
  useEffect(() => {
    onTripRef.current = onTripClick;
    onHoverRef.current = onTripHover;
    wishLabelRef.current = t("wishPin");
  });
  // With several trips, the one under the pointer comes forward.
  const [hovered, setHovered] = useState<string | null>(null);
  const several = trips.length > 1;
  const severalRef = useRef(several);
  useEffect(() => {
    severalRef.current = several;
  });
  const focused = several ? (focus ?? hovered) : null;
  const data = toGeoJSON(trips, home, wishes, pinsOnly);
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
          map.addSource("wishes", { type: "geojson", data: d.wishes });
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
          // Wide, invisible copies of the lines, so a route is easy to point at.
          for (const id of ["routes", "loops"])
            map.addLayer({
              id: `${id}-hit`,
              type: "line",
              source: id,
              paint: { "line-color": "#000000", "line-opacity": 0, "line-width": 16 },
            });
          map.addLayer({
            id: "home",
            type: "circle",
            source: "home",
            paint: {
              "circle-color": dark ? ROUTE.dark : ROUTE.light,
              "circle-radius": 6,
              "circle-stroke-color": colors.white,
              "circle-stroke-width": 2,
            },
          });
          map.addLayer({
            id: "stops",
            type: "circle",
            source: "stops",
            paint: {
              // Excursion places are hollow: white inside, red ring.
              "circle-color": ["case", ["get", "side"], colors.white, PIN],
              "circle-radius": ["case", ["get", "first"], 7, ["get", "side"], 4.5, 5],
              "circle-stroke-color": ["case", ["get", "side"], PIN, colors.white],
              "circle-stroke-width": ["case", ["get", "side"], 2.5, 2],
            },
          });
          // "Por visitar": bigger hollow pins with an accent ring, apart from trip pins (red).
          map.addLayer({
            id: "wishes",
            type: "circle",
            source: "wishes",
            paint: {
              "circle-color": colors.white,
              "circle-radius": 6,
              "circle-stroke-color": dark ? ROUTE.dark : ROUTE.light,
              "circle-stroke-width": 3,
            },
          });
          mapRef.current = map;
          setReady(true);
        });

        map.on("mouseenter", "stops", (e) => {
          if (!map) return;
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
        map.on("mouseleave", "stops", () => popup.remove());
        map.on("mouseenter", "wishes", (e) => {
          if (!map) return;
          const f = e.features?.[0];
          if (!f || f.geometry.type !== "Point") return;
          const el = document.createElement("div");
          el.className = "text-sm text-[#111418]";
          const b = document.createElement("strong");
          b.textContent = String(f.properties?.place ?? "");
          const s = document.createElement("div");
          s.textContent = String(f.properties?.note || wishLabelRef.current);
          el.append(b, s);
          popup
            .setLngLat(f.geometry.coordinates as [number, number])
            .setDOMContent(el)
            .addTo(map);
        });
        map.on("mouseleave", "wishes", () => popup.remove());
        // The trip under the pointer: a pin first, else a route or excursion loop.
        const tripAt = (point: { x: number; y: number }) => {
          if (!map?.getLayer("stops")) return null;
          const f = map.queryRenderedFeatures([point.x, point.y], { layers: ["stops", "routes-hit", "loops-hit"] })[0];
          const id = f?.properties?.tripId;
          return typeof id === "string" ? id : null;
        };
        map.on("mousemove", (e) => {
          if (!map) return;
          const id = tripAt(e.point);
          if (clickable) map.getCanvas().style.cursor = id ? "pointer" : "";
          if (!severalRef.current) return;
          setHovered(id);
          onHoverRef.current?.(id);
        });
        map.getCanvas().addEventListener("mouseleave", () => {
          setHovered(null);
          onHoverRef.current?.(null);
        });
        if (clickable) {
          map.on("click", (e) => {
            const id = tripAt(e.point);
            if (id) onTripRef.current?.(id);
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
      (map.getSource("wishes") as GeoJSONSource | undefined)?.setData(d.wishes);
      const pts = [...d.stops.features, ...d.home.features, ...(fitWishes ? d.wishes.features : [])].map(
        (f) => (f.geometry as GeoJSON.Point).coordinates,
      );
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
  }, [key, ready, fitWishes]);

  // Bring the focused trip forward: full colour, thicker, drawn on top; the rest faded.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const mine: ExpressionSpecification = ["==", ["get", "tripId"], focused ?? ""];
    const pick = (on: number, off: number, all: number) =>
      focused ? (["case", mine, on, off] as ExpressionSpecification) : all;
    map.setPaintProperty("routes", "line-opacity", pick(1, 0.25, 1));
    map.setPaintProperty("routes", "line-width", pick(5, 3, 3));
    map.setPaintProperty("loops", "line-opacity", pick(1, 0.25, 1));
    map.setPaintProperty("loops", "line-width", pick(3.5, 2.5, 2.5));
    map.setPaintProperty("stops", "circle-opacity", pick(1, 0.25, 1));
    map.setPaintProperty("stops", "circle-stroke-opacity", pick(1, 0.25, 1));
    map.setPaintProperty("journey", "line-opacity", focused ? 0.12 : 0.45);
    map.setLayoutProperty("routes", "line-sort-key", pick(1, 0, 0));
    map.setLayoutProperty("loops", "line-sort-key", pick(1, 0, 0));
    map.setLayoutProperty("stops", "circle-sort-key", pick(1, 0, 0));
  }, [focused, ready]);

  if (failed) {
    return (
      <div className={`${className} grid place-items-center bg-mist p-6 text-center text-soft`}>{t("mapFailed")}</div>
    );
  }
  return <div ref={box} className={`${className} bg-mist`} role="region" aria-label={t("mapLabel")} />;
}
