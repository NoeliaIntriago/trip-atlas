import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AppHeader } from "@/components/AppHeader";
import { CollageMaker } from "@/components/CollageMaker";
import { distance, formatRange, parseDay, sortTrips, tripDays, tripKm } from "@/lib/geo";
import { requireProfile } from "@/lib/profile";
import { splitRoute } from "@/lib/route";
import { loadTripPhotos } from "@/lib/trip-photos";
import { TRIP_SELECT, type Trip } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("collage");
  return { title: t("title") };
}

/** "Crear collage": pick photos and a design, download one picture. Made in the browser; nothing is saved. */
export default async function CollagePage({ params }: Params) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { supabase, userId, profile, email, home } = await requireProfile(`/trips/${id}/collage`);
  const { data } = await supabase.from("trips").select(TRIP_SELECT).eq("id", id).eq("user_id", userId).maybeSingle();
  if (!data) notFound();
  const [trip] = sortTrips([data as unknown as Trip]);
  const [photos, t, locale] = await Promise.all([loadTripPhotos(supabase, trip), getTranslations("trip"), getLocale()]);

  // The same line as the trip page's header, without countries (the stamp shows the country).
  const days = tripDays(trip);
  const dist = distance(tripKm(trip, home), profile.units);
  const subtitle = [
    trip.start_date ? formatRange(trip, locale) : null,
    days ? t("days", { count: days }) : null,
    dist > 0 ? t("dist", { n: dist.toLocaleString(locale), units: profile.units }) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const { main, loops } = splitRoute(trip.stops);

  return (
    <>
      <AppHeader profile={profile} email={email} />
      <CollageMaker
        trip={{
          id: trip.id,
          title: trip.title,
          slug: trip.slug,
          subtitle,
          code: trip.stops.find((s) => s.country_code)?.country_code ?? "?",
          year: parseDay(trip.start_date)?.getFullYear().toString() ?? "",
          coverId: trip.cover_photo_id,
          coverFocus: { x: trip.cover_x, y: trip.cover_y },
          stopOrder: trip.stops.map((s) => s.id),
          // Only what the map needs: places of the route, and each excursion's loop.
          route: main.map((s) => ({ name: s.place_name, lat: s.lat, lng: s.lng })),
          // Each stop's name and map point, for the place label (never the photo's own GPS).
          places: Object.fromEntries(trip.stops.map((s) => [s.id, { name: s.place_name, lat: s.lat, lng: s.lng }])),
          loops: loops.map((l) =>
            [l.base, ...l.stops, l.base].map((s) => ({ name: s.place_name, lat: s.lat, lng: s.lng })),
          ),
        }}
        photos={photos.map((p) => ({ id: p.id, stopId: p.stopId, thumb: p.thumb }))}
      />
    </>
  );
}
