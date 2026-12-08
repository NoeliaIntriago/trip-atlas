import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import es from "@/messages/es.json";

type Tree = { [k: string]: string | Tree };
const keys = (t: Tree, p = ""): string[] =>
  Object.entries(t).flatMap(([k, v]) => (typeof v === "string" ? [p + k] : keys(v, `${p}${k}.`)));

describe("messages", () => {
  it("Spanish and English have the same keys", () => {
    expect(keys(es as Tree).sort()).toEqual(keys(en as Tree).sort());
  });
  it("every validation error key has a message", () => {
    for (const k of [
      "titleRequired",
      "stopRequired",
      "stopName",
      "endBeforeStart",
      "badDate",
      "departBeforeArrive",
      "invalid",
      "badForm",
      "notFound",
      "sessionEnded",
      "saveFailed",
    ]) {
      expect(es.errors).toHaveProperty(k);
    }
  });
});
