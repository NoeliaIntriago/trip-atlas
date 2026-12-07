import { NextResponse, type NextRequest } from "next/server";
import { parsePhoton } from "@/lib/geocode";
import { getUserId } from "@/lib/supabase/server";

const GEOCODER = process.env.GEOCODER_URL ?? "https://photon.komoot.io/api/";

/** Place search for the trip editor. Signed-in users only, so the public
 *  geocoder isn't used by strangers through this site. */
export async function GET(req: NextRequest) {
  if (!(await getUserId())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 120) return NextResponse.json({ places: [] });

  const url = new URL(GEOCODER);
  url.searchParams.set("q", q);
  url.searchParams.set("limit", "8");
  // Photon has English, German and French names; otherwise it returns local names,
  // which suit Spanish (e.g. "Perú", "Ciudad de México").
  const lang = req.nextUrl.searchParams.get("lang");
  if (lang && ["en", "de", "fr"].includes(lang)) url.searchParams.set("lang", lang);

  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "trip-atlas (self-hosted travel journal)" },
      next: { revalidate: 60 * 60 * 24 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error(String(res.status));
    return NextResponse.json({ places: parsePhoton(await res.json()) });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
