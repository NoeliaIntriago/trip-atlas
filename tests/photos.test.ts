import { describe, expect, it } from "vitest";
import { finishSchema, matchStop, photoKeys } from "@/lib/photos";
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
