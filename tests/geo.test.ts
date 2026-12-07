import { describe, expect, it } from "vitest";
import { atlasStats, formatRange, haversineKm, pathKm, sortTrips, tripDays } from "@/lib/geo";
import type { Trip } from "@/lib/types";

const lima = { lat: -12.05, lng: -77.04 };
const cusco = { lat: -13.53, lng: -71.97 };

function trip(p: Partial<Trip>): Trip {
  return { id: "t", user_id: "u", title: "T", slug: "t", description: null, start_date: null, end_date: null, is_public: false, stops: [], ...p };
}
function stop(i: number, pt: { lat: number; lng: number }, country = "Peru") {
  return { id: `s${i}`, trip_id: "t", position: i, place_name: `P${i}`, region: null, country, country_code: null, ...pt, arrived_on: null, notes: null };
}

describe("distances", () => {
  it("Lima to Cusco is about 580 km", () => {
    expect(haversineKm(lima, cusco)).toBeGreaterThan(560);
    expect(haversineKm(lima, cusco)).toBeLessThan(600);
  });
  it("same point is 0 and path sums legs", () => {
    expect(haversineKm(lima, lima)).toBe(0);
    expect(pathKm([lima, cusco, lima])).toBeCloseTo(2 * haversineKm(lima, cusco), 6);
    expect(pathKm([])).toBe(0);
  });
});

describe("dates", () => {
  it("counts days inclusively and parses dates as local", () => {
    expect(tripDays({ start_date: "2026-03-18", end_date: "2026-03-27" })).toBe(10);
    expect(tripDays({ start_date: "2026-03-18", end_date: null })).toBe(1);
    expect(tripDays({ start_date: null, end_date: null })).toBeNull();
  });
  it("formats ranges", () => {
    expect(formatRange({ start_date: "2026-03-18", end_date: "2026-03-27" })).toBe("Mar 18 – Mar 27, 2026");
    expect(formatRange({ start_date: "2025-12-28", end_date: "2026-01-03" })).toBe("Dec 28, 2025 – Jan 3, 2026");
    expect(formatRange({ start_date: null, end_date: null })).toBe("No dates");
  });
  it("formats ranges in Spanish", () => {
    expect(formatRange({ start_date: "2026-03-18", end_date: "2026-03-27" }, "es")).toBe("18 mar – 27 mar 2026");
    expect(formatRange({ start_date: "2025-12-28", end_date: "2026-01-03" }, "es")).toBe("28 dic 2025 – 3 ene 2026");
  });
});

describe("sorting and stats", () => {
  it("orders trips by start date, undated last, and stops by position", () => {
    const out = sortTrips([
      trip({ id: "c" }),
      trip({ id: "b", start_date: "2026-01-01", stops: [stop(1, cusco), stop(0, lima)] }),
      trip({ id: "a", start_date: "2024-05-10" }),
    ]);
    expect(out.map((t) => t.id)).toEqual(["a", "b", "c"]);
    expect(out[1].stops.map((s) => s.position)).toEqual([0, 1]);
  });
  it("counts countries once", () => {
    const s = atlasStats([trip({ start_date: "2026-03-18", end_date: "2026-03-20", stops: [stop(0, lima), stop(1, cusco)] })]);
    expect(s).toMatchObject({ trips: 1, places: 2, countries: 1, days: 3 });
    expect(s.km).toBeGreaterThan(560);
  });
});
