"use server";

import { cookies } from "next/headers";
import { isTheme, THEME_COOKIE } from "./theme";

export async function setTheme(theme: string) {
  if (!isTheme(theme)) return;
  const jar = await cookies();
  if (theme === "system") jar.delete(THEME_COOKIE);
  else jar.set(THEME_COOKIE, theme, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}
