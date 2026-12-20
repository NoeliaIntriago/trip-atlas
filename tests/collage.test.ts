import { describe, expect, it } from "vitest";
import { coverCrop, formatCoords, layoutCollage, MARGIN, maxPhotos, pickForMe, SIZE } from "@/lib/collage";

const inside = (r: { x: number; y: number; w: number; h: number }, w: number, h: number) =>
  r.x >= MARGIN - 0.01 && r.y >= MARGIN - 0.01 && r.x + r.w <= w - MARGIN + 0.01 && r.y + r.h <= h - MARGIN + 0.01;

describe("layoutCollage", () => {
  it("keeps every cell inside the margins, for every design and format", () => {
    for (const layout of ["grid", "big", "postal", "strip"] as const)
      for (const format of ["square", "portrait", "story"] as const)
        for (const n of [1, 2, 3, 4, 5, 7, 9])
          for (const panel of [true, false]) {
            const { w, h } = SIZE[format];
            const out = layoutCollage(layout, format, n, panel);
            for (const r of [...out.photos, ...(out.panel ? [out.panel] : [])]) {
              expect(inside(r, w, h)).toBe(true);
              expect(r.w).toBeGreaterThan(0);
              expect(r.h).toBeGreaterThan(0);
            }
          }
  });
  it("shows at most each design's number of photos", () => {
    expect(layoutCollage("postal", "portrait", 9, true).photos).toHaveLength(4);
    expect(layoutCollage("grid", "portrait", 9, true).photos).toHaveLength(9);
    expect(layoutCollage("big", "square", 3, false).photos).toHaveLength(3);
    expect(maxPhotos("strip", "square")).toBe(3);
    expect(layoutCollage("strip", "story", 9, true).photos).toHaveLength(4);
  });
  it("puts the panel under the photos, bigger on the postal design", () => {
    const postal = layoutCollage("postal", "portrait", 4, true);
    const grid = layoutCollage("grid", "portrait", 4, true);
    expect(postal.panel!.h).toBeGreaterThan(grid.panel!.h);
    expect(postal.panel!.y).toBeGreaterThan(postal.photos[0].y + postal.photos[0].h);
    expect(layoutCollage("grid", "square", 4, false).panel).toBeNull();
  });
  it("puts the place label's one photo edge to edge, with no panel", () => {
    for (const format of ["square", "portrait", "story"] as const) {
      const out = layoutCollage("label", format, 4, true);
      expect(out.photos).toEqual([{ x: 0, y: 0, ...SIZE[format] }]);
      expect(out.panel).toBeNull();
    }
    expect(layoutCollage("label", "story", 0, true).photos).toHaveLength(0);
  });
  it("fills the last grid row", () => {
    const cells = layoutCollage("grid", "square", 5, false).photos;
    const last = cells.at(-1)!;
    expect(last.x + last.w).toBeCloseTo(SIZE.square.w - MARGIN);
  });
});

describe("coverCrop", () => {
  it("crops a wide photo to a square around the focus, never outside the photo", () => {
    expect(coverCrop(400, 200, 100, 100)).toEqual({ sx: 100, sy: 0, sw: 200, sh: 200 });
    expect(coverCrop(400, 200, 100, 100, 0, 50).sx).toBe(0);
    expect(coverCrop(400, 200, 100, 100, 100, 50).sx).toBe(200);
  });
});

describe("pickForMe", () => {
  const photos = [
    { id: "a1", stopId: "A" },
    { id: "a2", stopId: "A" },
    { id: "b1", stopId: "B" },
    { id: "c1", stopId: "C" },
    { id: "c2", stopId: "C" },
    { id: "x", stopId: null },
  ];
  it("starts with the cover, then one per stop", () => {
    expect(pickForMe(photos, ["A", "B", "C"], "c2", 3)).toEqual(["c2", "a1", "b1"]);
  });
  it("fills up with the rest, without repeats", () => {
    const got = pickForMe(photos, ["A", "B", "C"], null, 5);
    expect(got.slice(0, 3)).toEqual(["a1", "b1", "c1"]);
    expect(new Set(got).size).toBe(5);
  });
});

describe("formatCoords", () => {
  it("writes degrees with four decimals and the hemisphere", () => {
    expect(formatCoords(41.38251, 2.18523)).toBe("41.3825° N, 2.1852° E");
    expect(formatCoords(-12.0464, -77.0428)).toBe("12.0464° S, 77.0428° W");
    expect(formatCoords(0, 0)).toBe("0.0000° N, 0.0000° E");
  });
});
