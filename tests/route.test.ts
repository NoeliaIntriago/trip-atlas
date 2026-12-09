import { describe, expect, it } from "vitest";
import { haversineKm, journeyLegs, tripKm } from "@/lib/geo";
import { arc, arcPath, routeKm, routeLabel, splitRoute } from "@/lib/route";

const cuenca = { lat: -2.9, lng: -79.005 };
const inga = { lat: -2.543, lng: -78.875, excursion_id: "e1" };
const guala = { lat: -2.892, lng: -78.777, excursion_id: "e1" };
const cajas = { lat: -2.78, lng: -79.22, excursion_id: "e2" };
const guayaquil = { lat: -2.19, lng: -79.89 };

describe("splitRoute", () => {
  it("keeps bases on the main line and excursions as loops from the stop before them", () => {
    const { main, loops } = splitRoute([cuenca, inga, guala, cajas, guayaquil]);
    expect(main).toEqual([cuenca, guayaquil]);
    expect(loops).toEqual([
      { id: "e1", base: cuenca, stops: [inga, guala] },
      { id: "e2", base: cuenca, stops: [cajas] },
    ]);
  });
  it("treats an excursion place with no base before it as a normal stop", () => {
    expect(splitRoute([inga, cuenca]).main).toEqual([inga, cuenca]);
  });
});

describe("distance with excursions", () => {
  it("counts each excursion there and back", () => {
    const loop = haversineKm(cuenca, inga) + haversineKm(inga, guala) + haversineKm(guala, cuenca);
    expect(routeKm([cuenca, inga, guala])).toBeCloseTo(loop, 6);
  });
  it("goes home from the end of the main route, not from the last excursion place", () => {
    const home = { lat: -2.17, lng: -79.92 };
    const trip = { stops: [cuenca, inga, guala], from_home: true };
    expect(journeyLegs([trip], home)).toEqual([
      [home, cuenca],
      [cuenca, home],
    ]);
    expect(tripKm(trip, home)).toBeCloseTo(routeKm(trip.stops) + 2 * haversineKm(home, cuenca), 6);
  });
});

describe("curved lines", () => {
  it("starts and ends at the stops", () => {
    const pts = arc(cuenca, guayaquil);
    expect(pts[0][0]).toBeCloseTo(cuenca.lng, 6);
    expect(pts[0][1]).toBeCloseTo(cuenca.lat, 6);
    expect(pts.at(-1)![0]).toBeCloseTo(guayaquil.lng, 6);
    expect(pts.at(-1)![1]).toBeCloseTo(guayaquil.lat, 6);
  });
  it("bows to the left of the way you go", () => {
    // going east, left is north
    const pts = arc({ lat: 0, lng: 0 }, { lat: 0, lng: 10 });
    expect(pts[12][1]).toBeGreaterThan(0.5);
  });
  it("takes the short way across the date line", () => {
    const pts = arc({ lat: -17, lng: 178 }, { lat: -14, lng: -171 });
    expect(Math.max(...pts.map((p) => p[0]))).toBeGreaterThan(180); // drawn past 180, not around the world
  });
  it("joins arcs through several points without repeating them", () => {
    expect(arcPath([cuenca, inga, guala], 0.2, 10)).toHaveLength(21);
  });
});

describe("postcard route", () => {
  it("shows each base once with its excursions in brackets", () => {
    const st = (place_name: string, excursion_id: string | null = null) => ({
      place_name,
      excursion_id,
      lat: 0,
      lng: 0,
    });
    expect(routeLabel([st("Cuenca"), st("Ingapirca", "e"), st("Gualaceo", "e"), st("Guayaquil")])).toBe(
      "Cuenca (Ingapirca, Gualaceo) → Guayaquil",
    );
  });
});
