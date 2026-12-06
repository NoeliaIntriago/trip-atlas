import type { Trip } from "./types";

type Pt = { lat: number; lng: number };

/** Great-circle distance in km. */
export function haversineKm(a: Pt, b: Pt): number {
  const R = 6371;
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Sum of distances along a path of points. */
export function pathKm(points: Pt[]): number {
  let km = 0;
  for (let i = 1; i < points.length; i++) km += haversineKm(points[i - 1], points[i]);
  return km;
}

/** Trips oldest first; undated trips last. Stops in route order. */
export function sortTrips(trips: Trip[]): Trip[] {
  return [...trips]
    .map((t) => ({ ...t, stops: [...t.stops].sort((a, b) => a.position - b.position) }))
    .sort((a, b) => (a.start_date ?? "9999").localeCompare(b.start_date ?? "9999"));
}

export function atlasStats(trips: Trip[]) {
  const stops = trips.flatMap((t) => t.stops);
  const countries = new Set(
    stops.map((s) => (s.country_code ?? s.country ?? "").trim().toLowerCase()).filter(Boolean),
  );
  const days = trips.reduce((n, t) => n + (tripDays(t) ?? 0), 0);
  return { trips: trips.length, places: stops.length, countries: countries.size, km: Math.round(pathKm(stops)), days };
}

/** Parse YYYY-MM-DD as a local date (not UTC). */
export function parseDay(s: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}

export function tripDays(t: Pick<Trip, "start_date" | "end_date">): number | null {
  const a = parseDay(t.start_date);
  const b = parseDay(t.end_date) ?? a;
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / 864e5) + 1;
}

export function formatRange(t: Pick<Trip, "start_date" | "end_date">, locale = "en"): string {
  const a = parseDay(t.start_date);
  const b = parseDay(t.end_date);
  if (!a) return "No dates";
  const full: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };
  if (!b || b.getTime() === a.getTime()) return a.toLocaleDateString(locale, full);
  const sameYear = a.getFullYear() === b.getFullYear();
  const start = a.toLocaleDateString(locale, sameYear ? { day: "numeric", month: "short" } : full);
  return `${start} – ${b.toLocaleDateString(locale, full)}`;
}
