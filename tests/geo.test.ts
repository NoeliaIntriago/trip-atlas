import { describe, expect, it } from "vitest";
import {
  atlasStats,
  departures,
  distance,
  filterTrips,
  formatRange,
  haversineKm,
  journeyLegs,
  pathKm,
  presetRange,
  sortTrips,
  tripDays,
  tripKm,
  tripYears,
} from "@/lib/geo";
import type { Trip } from "@/lib/types";

const lima = { lat: -12.05, lng: -77.04 };
const cusco = { lat: -13.53, lng: -71.97 };

function trip(p: Partial<Trip>): Trip {
  return {
    id: "t",
    user_id: "u",
    title: "T",
    slug: "t",
    description: null,
    start_date: null,
    end_date: null,
    cover_photo_id: null,
    cover_x: 50,
    cover_y: 50,
    is_public: false,
    share_token: null,
    is_favorite: false,
    from_home: true,
    stops: [],
    excursions: [],
    ...p,
  };
}
function stop(i: number, pt: { lat: number; lng: number }, country = "Peru") {
  return {
    id: `s${i}`,
    trip_id: "t",
    position: i,
    place_name: `P${i}`,
    region: null,
    country,
    country_code: null,
    ...pt,
    arrived_on: null,
    departed_on: null,
    notes: null,
    excursion_id: null as string | null,
  };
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
    const s = atlasStats([
      trip({ start_date: "2026-03-18", end_date: "2026-03-20", stops: [stop(0, lima), stop(1, cusco)] }),
    ]);
    expect(s).toMatchObject({ trips: 1, places: 2, countries: 1, days: 3 });
    expect(s.km).toBeGreaterThan(560);
  });
});

describe("departures", () => {
  const stop = (arrived_on: string | null, departed_on: string | null = null) => ({ arrived_on, departed_on });
  it("fills from the next arrival, and the last from the trip end", () => {
    expect(departures([stop("2026-03-18"), stop("2026-03-20"), stop("2026-03-23")], "2026-03-27")).toEqual([
      "2026-03-20",
      "2026-03-23",
      "2026-03-27",
    ]);
  });
  it("keeps a departure that was typed in", () => {
    expect(departures([stop("2026-03-18", "2026-03-19"), stop("2026-03-20")], null)).toEqual(["2026-03-19", null]);
  });
});

describe("date filter", () => {
  const trips = [
    { id: "pe", start_date: "2026-03-18", end_date: "2026-03-27" },
    { id: "jp", start_date: "2025-11-02", end_date: "2025-11-11" },
    { id: "nye", start_date: "2024-12-30", end_date: "2025-01-02" },
    { id: "undated", start_date: null, end_date: null },
  ];
  const ids = (r: Parameters<typeof filterTrips>[1]) => filterTrips(trips, r).map((t) => t.id);

  it("shows everything with no range", () => expect(ids({})).toHaveLength(4));
  it("keeps trips that overlap the range", () => {
    expect(ids(presetRange(2025))).toEqual(["jp", "nye"]);
    expect(ids({ from: "2026-01" })).toEqual(["pe"]);
    expect(ids({ to: "2024-12" })).toEqual(["nye"]);
  });
  it("builds the quick ranges", () => {
    const today = new Date(2026, 11, 6);
    expect(presetRange("thisYear", today)).toEqual({ from: "2026-01", to: "2026-12" });
    expect(presetRange("last12", today)).toEqual({ from: "2026-01", to: "2026-12" });
    expect(presetRange("last12", new Date(2026, 2, 1))).toEqual({ from: "2025-04", to: "2026-03" });
  });
  it("lists trip years newest first", () => expect(tripYears(trips)).toEqual([2026, 2025, 2024]));
});

describe("distance", () => {
  it("converts to miles", () => {
    expect(distance(650, "km")).toBe(650);
    expect(distance(650, "mi")).toBe(404);
  });
});

describe("home", () => {
  const home = { lat: -2.19, lng: -79.89 }; // Guayaquil
  const beach = { lat: -2.7, lng: -80.25 };
  const there = haversineKm(home, beach);

  it("a one-place trip from home counts there and back", () => {
    expect(tripKm({ stops: [beach], from_home: true }, home)).toBeCloseTo(there * 2);
  });
  it("without a home, or not from home, only the route counts", () => {
    expect(tripKm({ stops: [beach], from_home: true }, null)).toBe(0);
    expect(tripKm({ stops: [lima, cusco], from_home: false }, home)).toBeCloseTo(haversineKm(lima, cusco));
  });
  it("a trip not from home continues from where the last one ended", () => {
    const legs = journeyLegs(
      [
        { stops: [lima, cusco], from_home: false },
        { stops: [beach], from_home: false },
      ],
      home,
    );
    expect(legs).toEqual([[cusco, beach]]);
  });
  it("after a trip from home, the next trip not from home starts at home", () => {
    const legs = journeyLegs(
      [
        { stops: [beach], from_home: true },
        { stops: [lima], from_home: false },
      ],
      home,
    );
    expect(legs).toEqual([
      [home, beach],
      [beach, home],
      [home, lima],
    ]);
  });
  it("atlas totals include the legs from home", () => {
    const s = atlasStats([trip({ stops: [stop(0, beach)] })], home);
    expect(s.km).toBe(Math.round(there * 2));
  });
  it("without a home, totals still join trips end to start", () => {
    const s = atlasStats([trip({ stops: [stop(0, lima)] }), trip({ stops: [stop(0, cusco)] })]);
    expect(s.km).toBe(Math.round(haversineKm(lima, cusco)));
  });
});
