import { describe, expect, it } from "vitest";
import { profileSchema, tripSchema, wishNoteSchema, wishSchema } from "@/lib/validation";

const stop = { place_name: "Cusco", lat: -13.5, lng: -71.9 };

describe("tripSchema", () => {
  it("accepts a minimal trip", () => {
    const r = tripSchema.safeParse({ title: " Peru ", stops: [stop] });
    expect(r.success).toBe(true);
    expect(r.data?.title).toBe("Peru");
  });
  it("needs a title and a stop", () => {
    expect(tripSchema.safeParse({ title: "", stops: [stop] }).success).toBe(false);
    expect(tripSchema.safeParse({ title: "x", stops: [] }).success).toBe(false);
  });
  it("rejects an end before the start and bad coordinates", () => {
    const r = tripSchema.safeParse({ title: "x", start_date: "2026-03-10", end_date: "2026-03-01", stops: [stop] });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(["end_date"]);
    expect(r.error?.issues[0].message).toBe("endBeforeStart");
    expect(tripSchema.safeParse({ title: "x", stops: [{ ...stop, lat: 91 }] }).success).toBe(false);
  });
});

describe("stop dates", () => {
  it("rejects a departure before the arrival", () => {
    const r = tripSchema.safeParse({
      title: "x",
      stops: [{ ...stop, arrived_on: "2026-03-20", departed_on: "2026-03-18" }],
    });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe("departBeforeArrive");
    expect(r.error?.issues[0].path).toEqual(["stops", 0, "departed_on"]);
  });
});

describe("profileSchema", () => {
  it("lower-cases usernames and checks their format", () => {
    expect(profileSchema.parse({ username: "Noe_Viaja" }).username).toBe("noe_viaja");
    expect(profileSchema.safeParse({ username: "no way" }).success).toBe(false);
    expect(profileSchema.safeParse({ username: "ab" }).success).toBe(false);
    expect(profileSchema.parse({}).units).toBe("km");
  });
});

describe("wishes", () => {
  it("takes a place from search, with an empty country code allowed", () => {
    expect(wishSchema.safeParse({ place_name: "Islandia", lat: 64.9, lng: -18.6, country_code: "" }).success).toBe(
      true,
    );
    expect(wishSchema.safeParse({ place_name: " ", lat: 0, lng: 0 }).success).toBe(false);
    expect(wishSchema.safeParse({ place_name: "x", lat: 91, lng: 0 }).success).toBe(false);
  });
  it("keeps notes short and trims them", () => {
    expect(wishNoteSchema.parse("  La Ring Road  ")).toBe("La Ring Road");
    expect(wishNoteSchema.safeParse("x".repeat(281)).success).toBe(false);
  });
});
