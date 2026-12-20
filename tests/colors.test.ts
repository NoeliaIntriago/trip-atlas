import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { colors } from "@/lib/colors";

// lib/colors.ts copies the page colours for the map, the collage canvas and emails.
// This keeps the copies equal to app/globals.css.
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const lightDark = (name: string) => {
  const m = new RegExp(`--${name}:\\s*light-dark\\((#[0-9a-f]{6}),\\s*(#[0-9a-f]{6})\\)`).exec(css);
  return m ? { light: m[1], dark: m[2] } : null;
};

describe("lib/colors", () => {
  it.each(["ink", "body", "soft", "line", "mist"] as const)("%s matches the light value in globals.css", (name) => {
    expect(lightDark(name)?.light).toBe(colors[name]);
  });

  it("primary matches both values in globals.css", () => {
    expect(lightDark("primary")).toEqual(colors.primary);
  });

  it("pin matches globals.css", () => {
    expect(css).toContain(`--pin: ${colors.pin};`);
  });
});
