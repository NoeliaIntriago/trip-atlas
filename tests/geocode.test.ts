import { describe, expect, it } from "vitest";
import { parsePhoton, parsePhotonReverse } from "@/lib/geocode";

describe("parsePhoton", () => {
  it("maps features to places and skips duplicates and junk", () => {
    const places = parsePhoton({
      features: [
        {
          geometry: { coordinates: [-71.967463, -13.53195] },
          properties: { name: "Cusco", state: "Cusco", country: "Peru", countrycode: "pe" },
        },
        {
          geometry: { coordinates: [-71.96, -13.53] },
          properties: { name: "Cusco", state: "Cusco", country: "Peru", countrycode: "PE" },
        },
        {
          geometry: { coordinates: [2.35, 48.86] },
          properties: { name: "Paris", state: "Île-de-France", country: "France", countrycode: "FR" },
        },
        { geometry: { coordinates: [0, 0] }, properties: {} },
      ],
    });
    expect(places).toHaveLength(2);
    expect(places[0]).toEqual({
      name: "Cusco",
      region: null,
      country: "Peru",
      country_code: "PE",
      lat: -13.53195,
      lng: -71.96746,
      label: "Cusco, Peru",
    });
    expect(places[1].label).toBe("Paris, Île-de-France, France");
  });
  it("handles bad input", () => {
    expect(parsePhoton(null)).toEqual([]);
    expect(parsePhoton({ features: "nope" as unknown })).toEqual([]);
  });
});

describe("parsePhotonReverse", () => {
  it("prefers the town over a restaurant or street name", () => {
    const place = parsePhotonReverse({
      features: [
        {
          geometry: { coordinates: [-78.42, -1.39] },
          properties: {
            type: "house",
            name: "Convoy",
            city: "Baños",
            state: "Tungurahua",
            country: "Ecuador",
            countrycode: "ec",
          },
        },
      ],
    });
    expect(place).toEqual({ name: "Baños", region: "Tungurahua", country: "Ecuador", country_code: "EC" });
  });
  it("uses the name when the result is the town itself, and handles nothing found", () => {
    expect(
      parsePhotonReverse({
        features: [{ geometry: { coordinates: [0, 0] }, properties: { type: "city", name: "Cusco", country: "Perú" } }],
      })?.name,
    ).toBe("Cusco");
    expect(parsePhotonReverse({ features: [] })).toBeNull();
  });
});
