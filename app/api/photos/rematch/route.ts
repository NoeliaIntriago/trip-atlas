import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { rematchStops } from "@/lib/photos";
import { createClient } from "@/lib/supabase/server";

const body = z.object({ tripId: z.uuid(), photoIds: z.array(z.uuid()).min(1).max(1000) });

/**
 * After a batch of uploads: places its photos again now that all of them are in, so each can
 * go between its neighbours in time. Photos moved by hand are never in a batch.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) return NextResponse.json({ error: "auth" }, { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { tripId, photoIds } = parsed.data;

  const [trip, photos] = await Promise.all([
    supabase
      .from("trips")
      .select(
        "id,end_date,stops(id,position,lat,lng,arrived_on,departed_on,excursion_id),excursions(id,left_on,back_on)",
      )
      .eq("id", tripId)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase.from("photos").select("id,stop_id,taken_at,lat,lng").eq("trip_id", tripId),
  ]);
  if (trip.error || photos.error) {
    console.error(`photo rematch failed: ${trip.error?.code ?? photos.error?.code}`);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
  if (!trip.data) return NextResponse.json({ error: "trip" }, { status: 404 });

  const placed = photos.data.map((p) => ({
    id: p.id as string,
    stopId: p.stop_id as string | null,
    takenAt: p.taken_at as string | null,
    lat: p.lat as number | null,
    lng: p.lng as number | null,
  }));
  const ids = photoIds.filter((id) => placed.some((p) => p.id === id));
  const result = rematchStops(ids, placed, trip.data.stops, trip.data.end_date, trip.data.excursions);
  const changed = placed.filter((p) => result.has(p.id) && result.get(p.id) !== p.stopId);
  const updates = await Promise.all(
    changed.map((p) =>
      supabase
        .from("photos")
        .update({ stop_id: result.get(p.id) })
        .eq("id", p.id)
        .eq("trip_id", tripId),
    ),
  );
  const failed = updates.find((u) => u.error);
  if (failed) console.error(`photo rematch update failed: ${failed.error?.code}`);

  revalidatePath(`/trips/${tripId}`);
  return NextResponse.json({ moved: changed.length });
}
