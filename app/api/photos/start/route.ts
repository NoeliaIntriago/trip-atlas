import { NextResponse } from "next/server";
import { photoKeys, QUOTA_BYTES, startSchema } from "@/lib/photos";
import { signUpload } from "@/lib/r2";
import { createClient } from "@/lib/supabase/server";

/**
 * Step 1 of an upload: checks the trip is yours and you have room, then returns
 * links to upload the resized photo and its thumbnail straight to R2.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) return NextResponse.json({ error: "auth" }, { status: 401 });

  const body = startSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { tripId, sourceHash, bytes, thumbBytes } = body.data;

  const [trip, used, twin] = await Promise.all([
    supabase.from("trips").select("id").eq("id", tripId).eq("user_id", userId).maybeSingle(),
    supabase.rpc("photo_bytes_used"),
    supabase.from("photos").select("id").eq("trip_id", tripId).eq("source_hash", sourceHash).limit(1),
  ]);
  if (trip.error || used.error || twin.error) {
    console.error(`photo start failed: ${trip.error?.code ?? used.error?.code ?? twin.error?.code}`);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
  if (!trip.data) return NextResponse.json({ error: "trip" }, { status: 404 });
  if (twin.data.length) return NextResponse.json({ error: "duplicate" }, { status: 409 });
  if (Number(used.data) + bytes + thumbBytes > QUOTA_BYTES) {
    return NextResponse.json({ error: "quota" }, { status: 413 });
  }

  const photoId = crypto.randomUUID();
  const keys = photoKeys(userId, tripId, photoId);
  const [uploadUrl, thumbUrl] = await Promise.all([signUpload(keys.storage_key), signUpload(keys.thumb_key)]);
  return NextResponse.json({ photoId, uploadUrl, thumbUrl });
}
