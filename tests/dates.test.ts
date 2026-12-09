import { describe, expect, it } from "vitest";
import { dateProblems, stopsSpan, tripSchema } from "@/lib/validation";

const stop = (arrived_on = "", departed_on = "") => ({ arrived_on, departed_on });

describe("dateProblems", () => {
  it("flags a stop moved outside a one-day trip, and offers the stop's day", () => {
    const t = { start_date: "2026-02-07", end_date: "2026-02-07", stops: [stop("2026-02-16")] };
    expect(dateProblems(t).errors).toEqual({ "stops.0.arrived_on": "stopOutsideTrip" });
    expect(stopsSpan(t.stops)).toEqual({ from: "2026-02-16", to: "2026-02-16" });
  });
  it("flags a trip that ends before it starts, without also blaming every stop", () => {
    const t = { start_date: "2026-02-16", end_date: "2026-02-06", stops: [stop("2026-02-16")] };
    expect(dateProblems(t).errors).toEqual({ end_date: "endBeforeStart" });
  });
  it("flags leaving a stop before arriving", () => {
    const t = { start_date: "2026-03-01", end_date: "2026-03-10", stops: [stop("2026-03-05", "2026-03-03")] };
    expect(dateProblems(t).errors).toEqual({ "stops.0.departed_on": "departBeforeArrive" });
  });
  it("only warns when stops are out of date order", () => {
    const t = { start_date: "2026-03-01", end_date: "2026-03-10", stops: [stop("2026-03-05"), stop("2026-03-02")] };
    expect(dateProblems(t)).toEqual({ errors: {}, warnings: { "stops.1.arrived_on": "stopBeforePrevious" } });
  });
  it("accepts consistent dates and missing ones", () => {
    expect(
      dateProblems({ start_date: "2026-03-01", end_date: "2026-03-03", stops: [stop("2026-03-01", "2026-03-03")] })
        .errors,
    ).toEqual({});
    expect(dateProblems({ start_date: "", end_date: "", stops: [stop(), stop("2026-01-01")] }).errors).toEqual({});
  });
});

describe("saving", () => {
  it("refuses a stop outside the trip's dates", () => {
    const r = tripSchema.safeParse({
      title: "Playa",
      start_date: "2026-02-07",
      end_date: "2026-02-07",
      stops: [{ place_name: "Playas", lat: -2.6, lng: -80.4, arrived_on: "2026-02-16" }],
    });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]).toMatchObject({ message: "stopOutsideTrip", path: ["stops", 0, "arrived_on"] });
  });
});
