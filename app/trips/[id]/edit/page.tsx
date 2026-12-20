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
import { Alert } from "@/components/ui/alert";
import { PageContainer } from "@/components/ui/PageContainer";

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
      <PageContainer className="pt-7 pb-16">
        {error === "delete" && (
          <Alert variant="destructive" className="mb-4 rounded-card p-4 text-base">
            {te("deleteFailed")}
          </Alert>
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
      </PageContainer>
    </>
  );
}
