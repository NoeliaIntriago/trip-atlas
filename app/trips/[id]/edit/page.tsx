import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { AppHeader } from "@/components/AppHeader";
import { TripForm } from "@/components/TripForm";
import { TripPhotosProvider } from "@/components/TripPhotos";
import { loadTripPhotos } from "@/lib/trip-photos";
import { sortTrips } from "@/lib/geo";
import { requireProfile } from "@/lib/profile";
import { TRIP_SELECT, type Trip } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("editTrip") };
}

export default async function EditTripPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();

  const { supabase, userId, profile, email, home } = await requireProfile(`/trips/${id}/edit`);
  const { data } = await supabase.from("trips").select(TRIP_SELECT).eq("id", id).eq("user_id", userId).maybeSingle();
  if (!data) notFound();
  const [trip] = sortTrips([data as unknown as Trip]);
  const [t, te, photos] = await Promise.all([
    getTranslations("meta"),
    getTranslations("editor"),
    loadTripPhotos(supabase, trip),
  ]);

  return (
    <>
      <AppHeader profile={profile} email={email} />
      <main className="mx-auto max-w-[1240px] px-4 pt-7 pb-16 sm:px-8">
        {error === "delete" && (
          <p role="alert" className="mb-4 rounded-[10px] bg-danger-tint p-4 text-danger">
            {te("deleteFailed")}
          </p>
        )}
        <TripPhotosProvider
          photos={photos}
          stops={trip.stops.map((s) => ({ id: s.id, name: s.place_name }))}
          tripId={trip.id}
          tripTitle={trip.title}
          coverId={trip.cover_photo_id}
          canEdit // the trip was loaded for its owner only
        >
          <TripForm trip={trip} title={t("editTrip")} units={profile.units} home={home} photoCount={photos.length} />
        </TripPhotosProvider>
      </main>
    </>
  );
}
