import { z } from "zod";
import { signView } from "@/lib/r2";
import { createClient } from "@/lib/supabase/server";

/**
 * One of your photos, served from the app's own address. The collage draws photos on a canvas,
 * and the browser lets a canvas be saved as a picture only when its photos come from the same
 * address as the page. The access rules decide who may read the photo, as everywhere else.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response(null, { status: 404 });
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return new Response(null, { status: 401 });
  const { data } = await supabase.from("photos").select("storage_key").eq("id", id.data).maybeSingle();
  if (!data) return new Response(null, { status: 404 });

  const file = await fetch(await signView(data.storage_key));
  if (!file.ok || !file.body) {
    console.error(`photo image failed: ${file.status}`);
    return new Response(null, { status: 502 });
  }
  return new Response(file.body, {
    headers: {
      "content-type": "image/jpeg",
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
    },
  });
}
