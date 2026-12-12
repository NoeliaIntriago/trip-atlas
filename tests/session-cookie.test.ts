import { describe, expect, it } from "vitest";
import { SESSION_MAX_AGE, sessionCookie } from "@/lib/supabase/cookies";

describe("sessionCookie", () => {
  it("hides the session from scripts and caps it at 30 days", () => {
    const out = sessionCookie({ path: "/", sameSite: "lax", httpOnly: false, maxAge: 400 * 24 * 60 * 60 }, true);
    expect(out).toEqual({ path: "/", sameSite: "lax", httpOnly: true, secure: true, maxAge: SESSION_MAX_AGE });
    expect(SESSION_MAX_AGE).toBe(30 * 24 * 60 * 60);
  });

  it("sets a lifetime when there is none and keeps a shorter one", () => {
    expect(sessionCookie(undefined, true).maxAge).toBe(SESSION_MAX_AGE);
    expect(sessionCookie({ maxAge: 60 }, true).maxAge).toBe(60);
  });

  it("keeps maxAge 0, which deletes the cookie on sign-out", () => {
    expect(sessionCookie({ maxAge: 0 }, true).maxAge).toBe(0);
  });

  it("is not secure-only on a plain http site, so local development still signs in", () => {
    expect(sessionCookie({}, false)).toMatchObject({ httpOnly: true, secure: false });
  });
});
