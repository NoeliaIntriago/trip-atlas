import { describe, expect, it } from "vitest";
import {
  mergeInto,
  nearStops,
  photosSpan,
  stopForDay,
  suggestStops,
  tripNameSuggestion,
  type ReadPhoto,
} from "@/lib/photo-stops";

const p = (key: string, takenAt: string | null, lat: number | null = null, lng: number | null = null): ReadPhoto => ({
  key,
  takenAt,
  lat,
  lng,
});
let n = 0;
const ids = () => `c${++n}`;

// Lima, then Cusco, then Machu Picchu and Aguas Calientes (about 6 km apart), plus two without location.
const trip = [
  p("lima1", "2026-03-18T10:00:00", -12.05, -77.04),
  p("lima2", "2026-03-19T12:00:00", -12.12, -77.03),
  p("cusco1", "2026-03-20T09:00:00", -13.53, -71.97),
  p("cusco2", "2026-03-22T18:00:00", -13.52, -71.98),
  p("mapi", "2026-03-24T07:00:00", -13.163, -72.545),
  p("aguas", "2026-03-26T15:00:00", -13.155, -72.525),
  p("nogps1", "2026-03-21T11:00:00"),
  p("nogps2", null),
];

describe("suggestStops", () => {
  it("groups photos by place, oldest first, and keeps those without location apart", () => {
    n = 0;
    const { clusters, unlocated } = suggestStops(trip, ids);
    expect(clusters.map((c) => [c.keys, c.from, c.to])).toEqual([
      [["lima1", "lima2"], "2026-03-18", "2026-03-19"],
      [["cusco1", "cusco2"], "2026-03-20", "2026-03-22"],
      [["mapi", "aguas"], "2026-03-24", "2026-03-26"],
    ]);
    expect(unlocated).toEqual(["nogps1", "nogps2"]);
  });

  it("keeps a place visited twice as one stop (Baños → Puyo → Baños)", () => {
    const { clusters } = suggestStops(
      [
        p("b1", "2026-02-10T10:00:00", -1.396, -78.424),
        p("puyo", "2026-02-11T15:00:00", -1.492, -78.002),
        p("b2", "2026-02-12T10:00:00", -1.397, -78.425),
      ],
      ids,
    );
    expect(clusters.map((c) => c.keys)).toEqual([["b1", "b2"], ["puyo"]]);
  });
});

describe("nearby stops and merging", () => {
  const photos = [p("a", "2026-03-24T07:00:00", -13.163, -72.545), p("b", "2026-03-26T07:00:00", -13.35, -72.4)];
  const { clusters } = suggestStops(photos, ids);
  it("suggests joining stops closer than 40 km", () => {
    const near = nearStops(clusters);
    expect(near[clusters[0].id]).toBe(clusters[1].id);
    expect(near[clusters[1].id]).toBe(clusters[0].id);
  });
  it("merges photos and days into the kept stop", () => {
    const merged = mergeInto(clusters, clusters[1].id, clusters[0].id, photos);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ keys: ["a", "b"], from: "2026-03-24", to: "2026-03-26", lat: -13.163 });
  });
});

describe("dates", () => {
  n = 0;
  const { clusters } = suggestStops(trip, ids);
  it("suggests the stop of the day for a photo without location", () => {
    expect(stopForDay("2026-03-21T11:00:00", clusters)).toBe(clusters[1].id);
    expect(stopForDay("2026-04-30T11:00:00", clusters)).toBeNull();
    expect(stopForDay(null, clusters)).toBeNull();
  });
  it("takes the trip's dates from the first and last photo", () => {
    expect(photosSpan(trip)).toEqual({ from: "2026-03-18", to: "2026-03-26" });
  });
});

describe("tripNameSuggestion", () => {
  it("names the trip after its countries and months", () => {
    expect(tripNameSuggestion(["Perú", "Perú"], "2026-03-18", "2026-03-27", "es")).toBe("Perú, marzo de 2026");
    expect(tripNameSuggestion(["Perú", "Bolivia"], "2026-03-28", "2026-04-02", "es")).toBe(
      "Perú y Bolivia, marzo – abril de 2026",
    );
    expect(tripNameSuggestion(["Japan"], "2026-12-28", "2027-01-03", "en")).toBe("Japan, December 2026 – January 2027");
    expect(tripNameSuggestion(["A", "B", "C"], null, null, "es")).toBe("A, B y C");
    expect(tripNameSuggestion([], null, null, "es")).toBeNull();
  });
});

describe("findExcursions", async () => {
  const { findExcursions } = await import("@/lib/photo-stops");
  const v = (stop: string, takenAt: string) => ({ stop, takenAt });
  it("finds a day out from a base and back", () => {
    const out = findExcursions([
      v("cuenca", "2026-10-31T18:00"),
      v("inga", "2026-11-01T10:00"),
      v("guala", "2026-11-01T14:00"),
      v("chorde", "2026-11-01T16:00"),
      v("cuenca", "2026-11-01T20:00"),
      v("cuenca", "2026-11-02T09:00"),
    ]);
    expect(out).toEqual([
      {
        id: "cuenca:inga,guala,chorde",
        base: "cuenca",
        places: ["inga", "guala", "chorde"],
        from: "2026-11-01",
        to: "2026-11-01",
      },
    ]);
  });
  it("finds several excursions from one base, and nights away", () => {
    const out = findExcursions([
      v("banos", "2026-03-10T10:00"),
      v("puyo", "2026-03-11T10:00"),
      v("banos", "2026-03-11T19:00"),
      v("tena", "2026-03-12T12:00"),
      v("tena", "2026-03-13T12:00"),
      v("banos", "2026-03-14T18:00"),
    ]);
    expect(out.map((o) => [o.base, o.places, o.from, o.to])).toEqual([
      ["banos", ["puyo"], "2026-03-11", "2026-03-11"],
      ["banos", ["tena"], "2026-03-12", "2026-03-14"],
    ]);
  });
  it("suggests nothing when you don't come back", () => {
    expect(
      findExcursions([v("cuenca", "2026-11-01T09:00"), v("inga", "2026-11-01T12:00"), v("gye", "2026-11-02T12:00")]),
    ).toEqual([]);
  });
  it("suggests nothing when a place in between is visited again later", () => {
    expect(
      findExcursions([
        v("a", "2026-01-01T01:00"),
        v("b", "2026-01-01T02:00"),
        v("a", "2026-01-01T03:00"),
        v("b", "2026-01-01T04:00"),
      ]),
    ).toEqual([]);
  });
});

describe("splitCluster", async () => {
  const { splitCluster, suggestStops } = await import("@/lib/photo-stops");
  const p = (key: string, lat: number, lng: number, takenAt: string) => ({ key, lat, lng, takenAt });
  const photos = [
    p("g1", -2.892, -78.777, "2026-11-01T14:00"),
    p("g2", -2.893, -78.778, "2026-11-01T14:30"),
    p("c1", -2.921, -78.773, "2026-11-01T16:00"),
  ];
  it("splits two towns a few km apart that were grouped as one stop", () => {
    const [one] = suggestStops(photos, () => "x").clusters;
    expect(one.keys).toHaveLength(3);
    let n = 0;
    const parts = splitCluster(one, photos, () => `new${n++}`);
    expect(parts.map((c) => [c.id, c.keys])).toEqual([
      ["x", ["g1", "g2"]],
      ["new0", ["c1"]],
    ]);
  });
  it("gives one part when the photos are all in one place", () => {
    const [one] = suggestStops(photos.slice(0, 2), () => "x").clusters;
    expect(splitCluster(one, photos)).toHaveLength(1);
  });
});
