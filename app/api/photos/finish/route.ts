import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { finishSchema, matchStop, MAX_DISPLAY_BYTES, MAX_THUMB_BYTES, photoKeys, QUOTA_BYTES } from "@/lib/photos";
import { deleteObject, headObject } from "@/lib/r2";
import { createClient } from "@/lib/supabase/server";

/**
 * Step 2 of an upload, after both files are in R2: checks what actually arrived,
 * picks the photo's stop and saves it to the trip.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) return NextResponse.json({ error: "auth" }, { status: 401 });

  const body = finishSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { tripId, photoId, sourceHash, width, height, takenAt, lat, lng } = body.data;
  const keys = photoKeys(userId, tripId, photoId);
  const discard = () => Promise.all([deleteObject(keys.storage_key), deleteObject(keys.thumb_key)]);

  const [main, thumb, trip, used] = await Promise.all([
    headObject(keys.storage_key),
    headObject(keys.thumb_key),
    supabase
      .from("trips")
      .select("id,end_date,stops(id,position,lat,lng,arrived_on,departed_on)")
      .eq("id", tripId)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase.rpc("photo_bytes_used"),
  ]);
  if (trip.error || used.error) {
    console.error(`photo finish failed: ${trip.error?.code ?? used.error?.code}`);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
  if (!trip.data) {
    await discard();
    return NextResponse.json({ error: "trip" }, { status: 404 });
  }
  if (!main || !thumb) return NextResponse.json({ error: "missing" }, { status: 400 });
  if (main.bytes > MAX_DISPLAY_BYTES || thumb.bytes > MAX_THUMB_BYTES) {
    await discard();
    return NextResponse.json({ error: "too-big" }, { status: 413 });
  }
  const bytes = main.bytes + thumb.bytes;
  if (Number(used.data) + bytes > QUOTA_BYTES) {
    await discard();
    return NextResponse.json({ error: "quota" }, { status: 413 });
  }

  const stopId = matchStop({ lat, lng, takenAt }, trip.data.stops, trip.data.end_date);
  const { error } = await supabase.from("photos").insert({
    id: photoId,
    trip_id: tripId,
    stop_id: stopId,
    ...keys,
    taken_at: takenAt,
    lat,
    lng,
    width,
    height,
    bytes,
    source_hash: sourceHash,
  });
  if (error?.code === "23505") {
    // Another upload of the same photo got there first.
    await discard();
    return NextResponse.json({ error: "duplicate" }, { status: 409 });
  }
  if (error) {
    console.error(`photo save failed: ${error.code} ${error.message}`);
    await discard();
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
  revalidatePath(`/trips/${tripId}`);
  return NextResponse.json({ stopId });
}
