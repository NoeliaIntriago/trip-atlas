import type { StyleSpecification } from "maplibre-gl";

/**
 * The map in dark mode: a small style of our own on OpenFreeMap's free data, in the app's
 * dark colours. (OpenFreeMap's own dark style is near-black, so continents barely show.)
 */
const LAND = "#2a313c";
const WATER = "#141920";
const BORDER = "#4b5566";
const ROAD = "#363e4b";
const LABEL = "#a7b0bd";
const FONT = ["Noto Sans Regular"];

export function darkMapStyle(): StyleSpecification {
  return {
    version: 8,
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: { omt: { type: "vector", url: "https://tiles.openfreemap.org/planet" } },
    layers: [
      { id: "land", type: "background", paint: { "background-color": LAND } },
      {
        id: "water",
        type: "fill",
        source: "omt",
        "source-layer": "water",
        paint: { "fill-color": WATER, "fill-antialias": false },
      },
      {
        id: "rivers",
        type: "line",
        source: "omt",
        "source-layer": "waterway",
        minzoom: 6,
        paint: { "line-color": WATER, "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.5, 12, 2] },
      },
      {
        id: "roads",
        type: "line",
        source: "omt",
        "source-layer": "transportation",
        minzoom: 5,
        filter: ["match", ["get", "class"], ["motorway", "trunk", "primary"], true, false],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": ROAD, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.5, 12, 3] },
      },
      {
        id: "borders",
        type: "line",
        source: "omt",
        "source-layer": "boundary",
        filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]],
        paint: { "line-color": BORDER, "line-width": ["interpolate", ["linear"], ["zoom"], 1, 0.6, 8, 1.5] },
      },
      {
        id: "cities",
        type: "symbol",
        source: "omt",
        "source-layer": "place",
        minzoom: 5,
        filter: ["match", ["get", "class"], ["city", "town"], true, false],
        layout: {
          "text-field": ["coalesce", ["get", "name:latin"], ["get", "name"]],
          "text-font": FONT,
          "text-size": 12,
        },
        paint: { "text-color": LABEL, "text-halo-color": WATER, "text-halo-width": 1.2 },
      },
      {
        id: "countries",
        type: "symbol",
        source: "omt",
        "source-layer": "place",
        maxzoom: 7,
        filter: ["==", ["get", "class"], "country"],
        layout: {
          "text-field": ["coalesce", ["get", "name:latin"], ["get", "name"]],
          "text-font": FONT,
          "text-size": 12,
        },
        paint: { "text-color": LABEL, "text-halo-color": WATER, "text-halo-width": 1.2 },
      },
    ],
  };
}
