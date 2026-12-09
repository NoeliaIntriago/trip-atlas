import { describe, expect, it } from "vitest";
import { finishSchema, matchStop, photoKeys, rematchStops } from "@/lib/photos";
import { exifTime } from "@/lib/prepare-photo";

// Baños, then Quito; trip ends the 14th.
const stops = [
  { id: "banos", position: 0, lat: -1.3964, lng: -78.4247, arrived_on: "2026-03-10", departed_on: null },
  { id: "quito", position: 1, lat: -0.1807, lng: -78.4678, arrived_on: "2026-03-12", departed_on: null },
];
const END = "2026-03-14";

describe("matchStop", () => {
  it("uses the nearest stop when the photo has GPS", () => {
    expect(matchStop({ lat: -1.39, lng: -78.43, takenAt: "2026-03-13T10:00:00" }, stops, END)).toBe("banos");
  });
  it("falls back to the day when GPS is far from every stop (a day trip)", () => {
    // Puyo, about 60 km from Baños, on a Baños day
    expect(matchStop({ lat: -1.4924, lng: -78.0024, takenAt: "2026-03-11T15:00:00" }, stops, END)).toBe("banos");
  });
  it("on a travel day, picks the stop arrived at", () => {
    expect(matchStop({ lat: null, lng: null, takenAt: "2026-03-12T18:00:00" }, stops, END)).toBe("quito");
  });
  it("uses the trip's end for the last stop", () => {
    expect(matchStop({ lat: null, lng: null, takenAt: "2026-03-14T09:00:00" }, stops, END)).toBe("quito");
  });
  it("leaves photos outside the trip, or with nothing to go on, without a stop", () => {
    expect(matchStop({ lat: null, lng: null, takenAt: "2026-04-01T09:00:00" }, stops, END)).toBeNull();
    expect(matchStop({ lat: null, lng: null, takenAt: null }, stops, END)).toBeNull();
    expect(matchStop({ lat: 48.85, lng: 2.35, takenAt: null }, stops, END)).toBeNull();
  });
  it("ignores stop order in the array and uses position", () => {
    expect(matchStop({ lat: null, lng: null, takenAt: "2026-03-12T18:00:00" }, [...stops].reverse(), END)).toBe(
      "quito",
    );
  });
});

// Cuenca, a day out to Ingapirca, Gualaceo and Chordeleg on the 1st, then back to Cuenca.
const CUENCA = { lat: -2.9, lng: -79.005 };
const day = [
  { id: "cuenca1", position: 0, ...CUENCA, arrived_on: "2026-10-31", departed_on: "2026-11-01" },
  { id: "ingapirca", position: 1, lat: -2.5426, lng: -78.8752, arrived_on: "2026-11-01", departed_on: null },
  { id: "gualaceo", position: 2, lat: -2.8925, lng: -78.7769, arrived_on: "2026-11-01", departed_on: null },
  { id: "chordeleg", position: 3, lat: -2.9196, lng: -78.7734, arrived_on: "2026-11-01", departed_on: null },
  { id: "cuenca2", position: 4, ...CUENCA, arrived_on: "2026-11-01", departed_on: "2026-11-03" },
];
const seen = [
  { takenAt: "2026-10-31T20:00:00", stopId: "cuenca1" },
  { takenAt: "2026-11-01T10:30:00", stopId: "ingapirca" },
  { takenAt: "2026-11-01T11:30:00", stopId: "ingapirca" },
  { takenAt: "2026-11-01T15:00:00", stopId: "gualaceo" },
  { takenAt: "2026-11-02T10:00:00", stopId: "cuenca2" },
];

describe("matchStop on a day with several stops", () => {
  it("puts a photo without location between its neighbours in time", () => {
    const at = (t: string) => matchStop({ lat: null, lng: null, takenAt: t }, day, "2026-11-03", seen);
    expect(at("2026-11-01T11:00:00")).toBe("ingapirca");
    expect(at("2026-11-01T16:00:00")).toBe("gualaceo"); // after Gualaceo, nothing later that day but Cuenca
    expect(at("2026-11-01T07:00:00")).toBe("cuenca1"); // before leaving
  });
  it("tells a place visited twice apart by time", () => {
    const at = (t: string) => matchStop({ ...CUENCA, takenAt: t }, day, "2026-11-03", seen);
    expect(at("2026-11-01T07:00:00")).toBe("cuenca1");
    expect(at("2026-11-01T20:00:00")).toBe("cuenca2");
  });
  it("without neighbours, keeps the old rule", () => {
    expect(matchStop({ lat: null, lng: null, takenAt: "2026-11-01T11:00:00" }, day, "2026-11-03")).toBe("cuenca2");
    expect(matchStop({ ...CUENCA, takenAt: "2026-11-01T20:00:00" }, day, "2026-11-03")).toBe("cuenca1");
  });
});

describe("rematchStops", () => {
  it("places a whole day's batch by its own photos' times", () => {
    const P = (id: string, takenAt: string, where: { lat: number; lng: number } | null) => ({
      id,
      stopId: null,
      takenAt,
      lat: where?.lat ?? null,
      lng: where?.lng ?? null,
    });
    const inga = { lat: -2.5426, lng: -78.8752 };
    const photos = [
      P("morning", "2026-11-01T07:00:00", CUENCA),
      P("inga1", "2026-11-01T10:30:00", inga),
      P("noGps", "2026-11-01T11:00:00", null),
      P("inga2", "2026-11-01T11:30:00", inga),
      P("evening", "2026-11-01T20:00:00", CUENCA),
    ];
    const r = rematchStops(
      photos.map((p) => p.id),
      photos,
      day,
      "2026-11-03",
    );
    expect(Object.fromEntries(r)).toEqual({
      morning: "cuenca1",
      inga1: "ingapirca",
      noGps: "ingapirca",
      inga2: "ingapirca",
      evening: "cuenca2",
    });
  });
});

describe("exifTime", () => {
  it("turns EXIF time into local ISO", () => {
    expect(exifTime("2026:03:12 10:22:33")).toBe("2026-03-12T10:22:33");
  });
  it("rejects empty or unset camera clocks", () => {
    expect(exifTime("0000:00:00 00:00:00")).toBeNull();
    expect(exifTime(undefined)).toBeNull();
    expect(exifTime("yesterday")).toBeNull();
  });
});

describe("photo data", () => {
  it("rounds location to about 100 m", () => {
    const r = finishSchema.parse({
      tripId: crypto.randomUUID(),
      photoId: crypto.randomUUID(),
      sourceHash: "a".repeat(64),
      width: 2048,
      height: 1536,
      takenAt: null,
      lat: -2.170998,
      lng: -79.922356,
    });
    expect([r.lat, r.lng]).toEqual([-2.171, -79.922]);
  });
  it("keeps files in the owner's trip folder", () => {
    expect(photoKeys("u1", "t1", "p1")).toEqual({ storage_key: "u/u1/t1/p1.jpg", thumb_key: "u/u1/t1/p1-t.jpg" });
  });
});
