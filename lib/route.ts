import { haversineKm } from "@/lib/geo";

type Pt = { lat: number; lng: number };
/** A stop in route order; excursion places carry their excursion's id. */
export type RouteStop = Pt & { excursion_id?: string | null };

/**
 * A trip's route in two parts: the main line through its bases and other stops, and each
 * excursion as a loop out of the stop just before it and back. Stops are in route order,
 * an excursion's places right after their base (the editor saves them so).
 */
export function splitRoute<T extends RouteStop>(stops: T[]) {
  const main: T[] = [];
  const loops: { id: string; base: T; stops: T[] }[] = [];
  for (const s of stops) {
    const base = main[main.length - 1];
    if (!s.excursion_id || !base) {
      main.push(s);
      continue;
    }
    const last = loops[loops.length - 1];
    if (last && last.id === s.excursion_id && last.base === base) last.stops.push(s);
    else loops.push({ id: s.excursion_id, base, stops: [s] });
  }
  return { main, loops };
}

const pathKm = (pts: Pt[]) => pts.slice(1).reduce((km, p, i) => km + haversineKm(pts[i], p), 0);

/** Distance along the route: the main line plus each excursion there and back. */
export function routeKm(stops: RouteStop[]) {
  const { main, loops } = splitRoute(stops);
  return pathKm(main) + loops.reduce((km, l) => km + pathKm([l.base, ...l.stops, l.base]), 0);
}

// Web Mercator, so a curve looks the same on the map wherever it is.
const toXY = (p: Pt) => [p.lng, (Math.log(Math.tan(Math.PI / 4 + (p.lat * Math.PI) / 360)) * 180) / Math.PI];
const toLngLat = ([x, y]: number[]): [number, number] => [
  x,
  (Math.atan(Math.exp((y * Math.PI) / 180)) * 360) / Math.PI - 90,
];

/**
 * A gentle arc from a to b as [lng, lat] points, bowing to the left of the way you go, so a
 * route reads as travel rather than a ruler line, and a loop out and back opens up.
 */
export function arc(a: Pt, b: Pt, bend = 0.18, steps = 24): [number, number][] {
  const p = toXY(a);
  const q = toXY({ lat: b.lat, lng: Math.abs(b.lng - a.lng) > 180 ? b.lng - Math.sign(b.lng - a.lng) * 360 : b.lng });
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  if (!dx && !dy) return [toLngLat(p)];
  const c = [(p[0] + q[0]) / 2 - dy * bend, (p[1] + q[1]) / 2 + dx * bend];
  const out: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push(
      toLngLat([u * u * p[0] + 2 * u * t * c[0] + t * t * q[0], u * u * p[1] + 2 * u * t * c[1] + t * t * q[1]]),
    );
  }
  return out;
}

/** Arcs through every point in order, joined into one line. */
export function arcPath(points: Pt[], bend?: number, steps?: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 1; i < points.length; i++) out.push(...arc(points[i - 1], points[i], bend, steps).slice(i > 1 ? 1 : 0));
  return out;
}

/** "Cuenca (Ingapirca, Gualaceo) → Guayaquil": each base once, its excursions in brackets. */
export function routeLabel(stops: (RouteStop & { place_name: string })[]) {
  const { main, loops } = splitRoute(stops);
  return main
    .map((s) => {
      const out = loops.filter((l) => l.base === s).flatMap((l) => l.stops.map((p) => p.place_name));
      return out.length ? `${s.place_name} (${out.join(", ")})` : s.place_name;
    })
    .join(" → ");
}
