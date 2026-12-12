import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";

const base = "https://tripatlas.example";

describe("safeNext", () => {
  it("keeps paths on this site, with their query and hash", () => {
    expect(safeNext("/atlas", base)).toBe("/atlas");
    expect(safeNext("/trips/new?wish=abc", base)).toBe("/trips/new?wish=abc");
    expect(safeNext("/trips/1#photos", base)).toBe("/trips/1#photos");
  });

  it("falls back to the atlas when there is nothing usable", () => {
    expect(safeNext(undefined, base)).toBe("/atlas");
    expect(safeNext(null, base)).toBe("/atlas");
    expect(safeNext("", base)).toBe("/atlas");
    expect(safeNext("atlas", base)).toBe("/atlas");
  });

  it.each([
    "//evil.example",
    "/\\evil.example",
    "/\\/evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "https://evil.example",
    "javascript:alert(1)",
  ])("refuses %j, which a browser would open as another site", (value) => {
    const next = safeNext(value, base);
    expect(next).toBe("/atlas");
    expect(new URL(next, base).origin).toBe(base);
  });

  it("never returns a value a browser reads as another site", () => {
    for (const value of ["/%5Cevil.example", "/\tevil.example", "/./\\evil.example", "/..//evil.example"]) {
      expect(new URL(safeNext(value, base), base).origin).toBe(base);
    }
  });
});
