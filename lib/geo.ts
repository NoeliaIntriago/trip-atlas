import { routeKm, splitRoute, type RouteStop } from "./route";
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

type LegTrip = { stops: RouteStop[]; from_home?: boolean };

/**
 * The straight legs outside each trip's own route, oldest trip first:
 * a trip that left from home goes home → first stop and last stop → home;
 * any other trip continues from where the previous trip ended. Excursions start and end
 * at their base, so only the main route's ends count.
 */
export function journeyLegs(trips: LegTrip[], home: Pt | null): [Pt, Pt][] {
  const legs: [Pt, Pt][] = [];
  let lastEnd: Pt | null = null;
  for (const t of trips) {
    const { main } = splitRoute(t.stops);
    if (!main.length) continue;
    const first = main[0];
    const last = main[main.length - 1];
    if (home && t.from_home !== false) {
      legs.push([home, first], [last, home]);
    } else if (lastEnd) {
      legs.push([lastEnd, first]);
    }
    lastEnd = home && t.from_home !== false ? home : last;
  }
  return legs;
}

/** One trip's distance: its route (each excursion there and back), plus to and from home when it left from home. */
export function tripKm(trip: LegTrip, home: Pt | null): number {
  const legs = home && trip.from_home !== false ? journeyLegs([trip], home) : [];
  return routeKm(trip.stops) + legs.reduce((km, [a, b]) => km + haversineKm(a, b), 0);
}

export function atlasStats(trips: Trip[], home: Pt | null = null) {
  const stops = trips.flatMap((t) => t.stops);
  const countries = new Set(stops.map((s) => (s.country_code ?? s.country ?? "").trim().toLowerCase()).filter(Boolean));
  const days = trips.reduce((n, t) => n + (tripDays(t) ?? 0), 0);
  const km =
    trips.reduce((n, t) => n + routeKm(t.stops), 0) +
    journeyLegs(trips, home).reduce((n, [a, b]) => n + haversineKm(a, b), 0);
  return { trips: trips.length, places: stops.length, countries: countries.size, km: Math.round(km), days };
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

const KM_PER_MI = 1.609344;

/** A distance in the person's units, rounded. */
export function distance(km: number, units: "km" | "mi"): number {
  return Math.round(units === "mi" ? km / KM_PER_MI : km);
}

/**
 * Departure date for each stop: the one typed in, else the next stop's arrival,
 * else (for the last stop) the trip's end date.
 */
export function departures(
  stops: { arrived_on: string | null; departed_on: string | null }[],
  endDate: string | null,
): (string | null)[] {
  return stops.map((s, i) => {
    if (s.departed_on) return s.departed_on;
    const next = stops[i + 1];
    return (next ? next.arrived_on : endDate) || null;
  });
}

/** "2026-03" style month range, both ends optional and inclusive. */
export type MonthRange = { from?: string; to?: string };

/** Trips that overlap the range. With no range, every trip, dated or not. */
export function filterTrips<T extends Pick<Trip, "start_date" | "end_date">>(trips: T[], range: MonthRange): T[] {
  if (!range.from && !range.to) return trips;
  return trips.filter((t) => {
    if (!t.start_date) return false;
    const start = t.start_date.slice(0, 7);
    const end = (t.end_date ?? t.start_date).slice(0, 7);
    return (!range.to || start <= range.to) && (!range.from || end >= range.from);
  });
}

/** Years that have at least one trip, newest first. */
export function tripYears(trips: Pick<Trip, "start_date">[]): number[] {
  const ys = new Set(trips.map((t) => parseDay(t.start_date)?.getFullYear()).filter((y): y is number => !!y));
  return [...ys].sort((a, b) => b - a);
}

const pad = (n: number) => String(n).padStart(2, "0");
export const monthOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

/** Ranges for the quick filter buttons. */
export function presetRange(preset: "all" | "thisYear" | "last12" | number, today = new Date()): MonthRange {
  if (preset === "all") return {};
  if (preset === "thisYear") return { from: `${today.getFullYear()}-01`, to: `${today.getFullYear()}-12` };
  if (preset === "last12") {
    const from = new Date(today.getFullYear(), today.getMonth() - 11, 1);
    return { from: monthOf(from), to: monthOf(today) };
  }
  return { from: `${preset}-01`, to: `${preset}-12` };
}

/** "18 mar" / "Mar 18" for a single day. */
export function formatDay(s: string | null | undefined, locale = "en", withYear = false): string {
  const d = parseDay(s);
  if (!d) return "";
  return d.toLocaleDateString(
    locale,
    withYear ? { day: "numeric", month: "short", year: "numeric" } : { day: "numeric", month: "short" },
  );
}

/** Distinct country names along the route, in order. */
export function countriesOf(stops: { country: string | null }[]): string[] {
  return [...new Set(stops.map((s) => s.country).filter((c): c is string => !!c))];
}
