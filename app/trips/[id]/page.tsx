import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AppHeader } from "@/components/AppHeader";
import { TripView } from "@/components/TripView";
import { sortTrips } from "@/lib/geo";
import { requireProfile } from "@/lib/profile";
import { loadTripPhotos } from "@/lib/trip-photos";
import { TRIP_SELECT, type Trip } from "@/lib/types";
import { sharedTripUrl } from "@/lib/public";
type Params = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> };

async function loadTrip(id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const ctx = await requireProfile(`/trips/${id}`);
  const { data } = await ctx.supabase
    .from("trips")
    .select(TRIP_SELECT)
    .eq("id", id)
    .eq("user_id", ctx.userId)
    .maybeSingle();
  if (!data) notFound();
  const [trip] = sortTrips([data as unknown as Trip]);
  return { ...ctx, trip };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { trip } = await loadTrip((await params).id);
  return { title: trip.title };
}

export default async function TripPage({ params, searchParams }: Params) {
  const { id } = await params;
  const { error } = await searchParams;
  const { trip, profile, email, home, supabase } = await loadTrip(id);
  const photos = await loadTripPhotos(supabase, trip);
  return (
    <>
      <AppHeader profile={profile} email={email} />
      <TripView
        trip={trip}
        photos={photos}
        units={profile.units}
        home={home}
        owner
        error={error}
        shareUrl={trip.share_token ? sharedTripUrl(trip.share_token) : null}
      />
    </>
  );
}
