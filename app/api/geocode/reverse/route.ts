import { NextResponse, type NextRequest } from "next/server";
import { parsePhotonReverse } from "@/lib/geocode";
import { getUserId } from "@/lib/supabase/server";

const GEOCODER = process.env.GEOCODER_URL || "https://photon.komoot.io/api/";

/** The town at a point, to name stops suggested from photos. Signed-in users only. */
export async function GET(req: NextRequest) {
  if (!(await getUserId())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lng = Number(req.nextUrl.searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  // Rounded to about 1 km: enough to name the town, without sending exactly where you were.
  const url = new URL("../reverse", GEOCODER);
  url.searchParams.set("lat", lat.toFixed(2));
  url.searchParams.set("lon", lng.toFixed(2));
  url.searchParams.set("limit", "1");
  const lang = req.nextUrl.searchParams.get("lang");
  if (lang && ["en", "de", "fr"].includes(lang)) url.searchParams.set("lang", lang);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "trip-atlas (self-hosted travel journal)" },
      next: { revalidate: 60 * 60 * 24 * 7 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error(String(res.status));
    return NextResponse.json({ place: parsePhotonReverse(await res.json()) });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}
