import { departures, haversineKm, parseDay } from "@/lib/geo";
import type { Excursion, Stop } from "@/lib/types";

/** Nights away from the base (0 for a day trip); null without both dates. */
export function nightsAway(e: Pick<Excursion, "left_on" | "back_on">): number | null {
  const a = parseDay(e.left_on);
  const b = parseDay(e.back_on ?? e.left_on);
  return a && b ? Math.round((b.getTime() - a.getTime()) / 864e5) : null;
}

/** Each base stop's excursions, earliest first, with their places in route order. */
export function excursionsByBase(stops: Stop[], excursions: Excursion[]) {
  const byBase = new Map<string, (Excursion & { places: Stop[] })[]>();
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  for (const e of excursions) {
    const places = sorted.filter((s) => s.excursion_id === e.id);
    if (!places.length) continue;
    // Without its own dates, an excursion runs from its first place's day to its last.
    const days = places
      .flatMap((p) => [p.arrived_on, p.departed_on])
      .filter((d): d is string => !!d)
      .sort();
    const left_on = e.left_on ?? days[0] ?? null;
    const back_on = e.back_on ?? (e.left_on ? null : days.at(-1)) ?? left_on;
    const list = byBase.get(e.base_stop_id) ?? [];
    list.push({ ...e, left_on, back_on, places });
    byBase.set(e.base_stop_id, list);
  }
  for (const list of byBase.values())
    list.sort(
      (a, b) => (a.left_on ?? "9999").localeCompare(b.left_on ?? "9999") || a.places[0].position - b.places[0].position,
    );
  return byBase;
}

type Placed = { id: string; lat: number; lng: number; excursion_id?: string | null };
type Outing = { id: string; base_stop_id: string; left_on?: string | null };

/**
 * Stops in the order they are saved: each base or other stop, then its excursions (earliest
 * first), each with its places in their own order. Places whose excursion or base is gone
 * become normal stops.
 */
export function saveOrder<S extends Placed>(stops: S[], excursions: Outing[]): S[] {
  const main = stops.filter((s) => !s.excursion_id || !excursions.some((e) => e.id === s.excursion_id));
  const out: S[] = [];
  for (const s of main) {
    out.push(s.excursion_id ? { ...s, excursion_id: null } : s);
    excursions
      .filter((e) => e.base_stop_id === s.id)
      .sort((a, b) => (a.left_on || "9999").localeCompare(b.left_on || "9999"))
      .forEach((e) => out.push(...stops.filter((p) => p.excursion_id === e.id)));
  }
  return out;
}

const SAME_PLACE_KM = 3;

/**
 * "Volviste a Cuenca": a stop on the main route that repeats an earlier one, with stops in
 * between that could be an excursion from it. Returns the first such pair, or null.
 */
export function findReturn<S extends Placed>(main: S[], dismissed: ReadonlySet<string> = new Set()) {
  for (let j = 2; j < main.length; j++) {
    for (let i = j - 2; i >= 0; i--) {
      if (haversineKm(main[i], main[j]) > SAME_PLACE_KM) continue;
      if (dismissed.has(`${main[i].id}:${main[j].id}`)) break;
      return { base: main[i], again: main[j], between: main.slice(i + 1, j) };
    }
  }
  return null;
}

type Stay = {
  id: string;
  position: number;
  arrived_on: string | null;
  departed_on: string | null;
  excursion_id?: string | null;
};
type Away = { id: string; left_on: string | null; back_on: string | null };

/**
 * The last day at each stop (stops in position order). Bases and other stops run to the next
 * stop on the main route, so a base covers its excursion days too; an excursion place runs to
 * the next place of its excursion, else to the day back.
 */
export function stayEnds(stops: Stay[], endDate: string | null, excursions: Away[] = []): (string | null)[] {
  const ordered = [...stops].sort((a, b) => a.position - b.position);
  const isPlace = (s: Stay) => !!s.excursion_id && excursions.some((e) => e.id === s.excursion_id);
  const main = ordered.filter((s) => !isPlace(s));
  const mainEnds = departures(main, endDate);
  return ordered.map((s) => {
    if (!isPlace(s)) return mainEnds[main.indexOf(s)] ?? null;
    const e = excursions.find((x) => x.id === s.excursion_id)!;
    const places = ordered.filter((p) => p.excursion_id === s.excursion_id);
    return s.departed_on || places[places.indexOf(s) + 1]?.arrived_on || e.back_on || e.left_on || s.arrived_on;
  });
}
