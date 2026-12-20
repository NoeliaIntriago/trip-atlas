import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { cache } from "react";
import { Logo } from "@/components/ui/Logo";
import { TripView } from "@/components/TripView";
import { formatRange, sortTrips } from "@/lib/geo";
import { routeLabel } from "@/lib/route";
import { getAuth } from "@/lib/supabase/server";
import { signPhotos, type PhotoRow } from "@/lib/trip-photos";
import type { Excursion, Stop, Trip, Units } from "@/lib/types";
import { usernameSchema } from "@/lib/validation";
import { ButtonLink } from "@/components/ui/button";
import { HeaderFrame } from "@/components/ui/HeaderFrame";

type Params = { params: Promise<{ username: string; slug: string }> };

type Public = {
  trip: Omit<Trip, "stops" | "excursions">;
  stops: Stop[];
  excursions: Excursion[];
  photos: PhotoRow[];
  owner: { username: string; display_name: string | null; units: Units };
};

/**
 * A public trip by its owner's username and its slug; anyone can open it, signed in or not.
 * get_public_trip() leaves out what a visitor shouldn't get: the trip's secret link and where
 * each photo was taken. Even its owner sees only public trips here.
 */
const loadPublicTrip = cache(async (username: string, slug: string) => {
  const name = usernameSchema.safeParse(decodeURIComponent(username));
  if (!name.success || slug.length > 200) notFound();
  const { supabase, userId: viewer } = await getAuth();
  const { data, error } = await supabase.rpc("get_public_trip", {
    p_username: name.data,
    p_slug: decodeURIComponent(slug),
  });
  if (error) console.error(`public trip failed: ${error.code} ${error.message}`);
  const found = data as Public | null;
  if (!found?.trip) notFound();
  const [trip] = sortTrips([{ ...found.trip, stops: found.stops, excursions: found.excursions }]);
  return {
    trip,
    photos: found.photos,
    owner: { name: found.owner.display_name || found.owner.username, units: found.owner.units },
    signedIn: Boolean(viewer),
    isOwner: viewer === trip.user_id,
  };
});

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { username, slug } = await params;
  const { trip, owner } = await loadPublicTrip(username, slug);
  const [t, locale] = await Promise.all([getTranslations("trip"), getLocale()]);
  const description = [trip.start_date ? formatRange(trip, locale) : null, routeLabel(trip.stops) || null]
    .filter(Boolean)
    .join(" · ");
  const title = `${trip.title} · ${t("byline", { name: owner.name })}`;
  return {
    title,
    description,
    // Shared by link, not listed: search engines are asked not to index it.
    robots: { index: false, follow: false },
    openGraph: { title, description, type: "article" },
  };
}

export default async function PublicTripPage({ params }: Params) {
  const { username, slug } = await params;
  const { trip, photos: rows, owner, signedIn, isOwner } = await loadPublicTrip(username, slug);
  const [photos, t] = await Promise.all([signPhotos(rows, trip), getTranslations("trip")]);
  return (
    <>
      <HeaderFrame>
        <Logo href={signedIn ? "/atlas" : "/"} />
        {isOwner ? (
          <ButtonLink href={`/trips/${trip.id}`} size="sm" icon="edit">
            {t("openOwn")}
          </ButtonLink>
        ) : (
          !signedIn && (
            <ButtonLink href="/login" size="sm" icon="right">
              {t("signIn")}
            </ButtonLink>
          )
        )}
      </HeaderFrame>
      {/* No home and no editing on a public page (see TripView). */}
      <TripView trip={trip} photos={photos} units={owner.units} home={null} owner={false} byline={owner.name} />
    </>
  );
}
