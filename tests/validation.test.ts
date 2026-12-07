import { describe, expect, it } from "vitest";
import { tripSchema } from "@/lib/validation";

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
