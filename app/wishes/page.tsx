import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppHeader } from "@/components/AppHeader";
import type { MapTrip } from "@/components/AtlasMap";
import { WishList } from "@/components/WishList";
import { requireProfile } from "@/lib/profile";
import { TRIP_SELECT, WISH_SELECT, type Trip, type Wish } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("wishes") };
}

/** "Por visitar": places you want to go, as hollow pins next to the places you've been. */
export default async function WishesPage() {
  const { supabase, userId, email, profile } = await requireProfile("/wishes");
  const [{ data, error }, { data: tripRows }] = await Promise.all([
    supabase.from("wishes").select(WISH_SELECT).eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("trips").select(TRIP_SELECT).eq("user_id", userId),
  ]);
  if (error) console.error(`load wishes failed: ${error.code} ${error.message}`);
  // Where you've been, for the map (drawn as pins only).
  const trips: MapTrip[] = ((tripRows ?? []) as unknown as Trip[]).map((t) => ({
    id: t.id,
    title: t.title,
    stops: t.stops.map((s) => ({ tripId: t.id, title: t.title, place: s.place_name, lat: s.lat, lng: s.lng })),
  }));

  return (
    <>
      <AppHeader profile={profile} email={email} active="wishes" />
      <WishList initial={(data ?? []) as Wish[]} trips={trips} loadFailed={Boolean(error)} />
    </>
  );
}
