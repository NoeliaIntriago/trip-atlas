import { describe, expect, it } from "vitest";
import { findReturn, nightsAway, saveOrder } from "@/lib/excursions";

const at = (id: string, lat: number, lng: number, excursion_id: string | null = null) => ({
  id,
  lat,
  lng,
  excursion_id,
});
const cuenca = at("c", -2.9, -79.005);
const inga = at("i", -2.543, -78.875);
const guala = at("g", -2.892, -78.777);
const cuenca2 = at("c2", -2.905, -79.0);
const gye = at("y", -2.19, -79.89);

describe("nightsAway", () => {
  it("is 0 for a day trip and counts nights otherwise", () => {
    expect(nightsAway({ left_on: "2026-11-01", back_on: "2026-11-01" })).toBe(0);
    expect(nightsAway({ left_on: "2026-03-12", back_on: "2026-03-14" })).toBe(2);
    expect(nightsAway({ left_on: "2026-11-01", back_on: null })).toBe(0);
    expect(nightsAway({ left_on: null, back_on: null })).toBeNull();
  });
});

describe("saveOrder", () => {
  it("puts each excursion's places right after its base, earliest excursion first", () => {
    const cajas = at("k", -2.78, -79.22, "e2");
    const order = saveOrder(
      [cuenca, gye, { ...inga, excursion_id: "e1" }, cajas, { ...guala, excursion_id: "e1" }],
      [
        { id: "e2", base_stop_id: "c", left_on: "2026-11-03" },
        { id: "e1", base_stop_id: "c", left_on: "2026-11-01" },
      ],
    );
    expect(order.map((s) => s.id)).toEqual(["c", "i", "g", "k", "y"]);
  });
  it("turns places of a missing excursion into normal stops", () => {
    expect(saveOrder([cuenca, { ...inga, excursion_id: "gone" }], [])).toEqual([cuenca, inga]);
  });
});

describe("findReturn", () => {
  it("finds a return to an earlier stop with places in between", () => {
    const r = findReturn([cuenca, inga, guala, cuenca2, gye]);
    expect(r?.base).toBe(cuenca);
    expect(r?.again).toBe(cuenca2);
    expect(r?.between).toEqual([inga, guala]);
  });
  it("asks nothing when you don't come back, or come straight back", () => {
    expect(findReturn([cuenca, inga, gye])).toBeNull();
    expect(findReturn([cuenca, cuenca2, gye])).toBeNull();
  });
  it("stops asking once answered no", () => {
    expect(findReturn([cuenca, inga, cuenca2], new Set(["c:c2"]))).toBeNull();
  });
});

describe("excursion dates", async () => {
  const { excursionProblems, tripSchema } = await import("@/lib/validation");
  const base = { id: "11111111-1111-4111-8111-111111111111", arrived_on: "2026-10-31", departed_on: "2026-11-03" };
  const ex = (id: string, left_on: string, back_on = left_on) => ({ id, base_stop_id: base.id, left_on, back_on });
  it("blocks coming back before leaving, and two excursions on the same days", () => {
    const p = excursionProblems({
      stops: [base],
      excursions: [ex("a", "2026-11-02", "2026-11-01"), ex("b", "2026-11-01"), ex("c", "2026-11-01")],
    });
    expect(p.errors).toEqual({ "excursions.0.back_on": "backBeforeLeft", "excursions.2.left_on": "excursionsOverlap" });
  });
  it("only warns about days outside the base's stay", () => {
    const p = excursionProblems({ stops: [base], excursions: [ex("a", "2026-11-05")] });
    expect(p.errors).toEqual({});
    expect(p.warnings).toEqual({ "excursions.0.left_on": "excursionOutsideBase" });
  });
  it("refuses an excursion from a stop that isn't in the trip", () => {
    const r = tripSchema.safeParse({
      title: "T",
      stops: [{ ...base, place_name: "Cuenca", lat: 0, lng: 0 }],
      excursions: [
        { id: "22222222-2222-4222-8222-222222222222", base_stop_id: "33333333-3333-4333-8333-333333333333" },
      ],
    });
    expect(r.success).toBe(false);
  });
});

describe("photos on excursion days", async () => {
  const { matchStop, rematchStops } = await import("@/lib/photos");
  const { stayEnds } = await import("@/lib/excursions");
  const stops = [
    { id: "cuenca", position: 0, lat: -2.9, lng: -79.005, arrived_on: "2026-10-31", departed_on: null },
    {
      id: "inga",
      position: 1,
      lat: -2.543,
      lng: -78.875,
      arrived_on: "2026-11-01",
      departed_on: null,
      excursion_id: "e",
    },
    {
      id: "chorde",
      position: 2,
      lat: -2.94,
      lng: -78.77,
      arrived_on: "2026-11-01",
      departed_on: null,
      excursion_id: "e",
    },
    { id: "gye", position: 3, lat: -2.19, lng: -79.89, arrived_on: "2026-11-03", departed_on: null },
  ];
  const excursions = [{ id: "e", left_on: "2026-11-01", back_on: "2026-11-01" }];

  it("lets the base cover its excursion days", () => {
    expect(stayEnds(stops, "2026-11-04", excursions)).toEqual(["2026-11-03", "2026-11-01", "2026-11-01", "2026-11-04"]);
  });
  it("puts a photo without location from the excursion day on the excursion, not the base", () => {
    const photo = { lat: null, lng: null, takenAt: "2026-11-01T15:00:00" };
    const before = [{ takenAt: "2026-10-31T20:00:00", stopId: "cuenca" }];
    expect(matchStop(photo, stops, "2026-11-04", before, excursions)).toBe("inga"); // the first place out
    // between two Ingapirca photos it stays at Ingapirca
    const around = [
      { takenAt: "2026-11-01T10:00:00", stopId: "inga" },
      { takenAt: "2026-11-01T16:00:00", stopId: "inga" },
    ];
    expect(matchStop(photo, stops, "2026-11-04", around, excursions)).toBe("inga");
  });
  it("puts a photo from the next day back at the base", () => {
    const photo = { lat: null, lng: null, takenAt: "2026-11-02T11:00:00" };
    expect(matchStop(photo, stops, "2026-11-04", [], excursions)).toBe("cuenca");
  });
  it("rechecks a batch with the excursion in mind", () => {
    const photos = [
      { id: "a", stopId: null, takenAt: "2026-11-01T10:00:00", lat: -2.543, lng: -78.875 },
      { id: "b", stopId: null, takenAt: "2026-11-01T11:00:00", lat: null, lng: null },
    ];
    expect(rematchStops(["a", "b"], photos, stops, "2026-11-04", excursions).get("b")).toBe("inga");
  });
});

describe("excursionsByBase", async () => {
  const { excursionsByBase } = await import("@/lib/excursions");
  it("takes an undated excursion's days from its places", () => {
    const stop = (id: string, position: number, arrived_on: string | null, excursion_id: string | null) =>
      ({ id, position, arrived_on, departed_on: null, excursion_id }) as unknown as import("@/lib/types").Stop;
    const byBase = excursionsByBase(
      [stop("c", 0, "2026-10-31", null), stop("i", 1, "2026-11-01", "e"), stop("g", 2, "2026-11-01", "e")],
      [{ id: "e", trip_id: "t", base_stop_id: "c", left_on: null, back_on: null, name: null }],
    );
    const [e] = byBase.get("c")!;
    expect([e.left_on, e.back_on, e.places.map((p) => p.id)]).toEqual(["2026-11-01", "2026-11-01", ["i", "g"]]);
  });
});
