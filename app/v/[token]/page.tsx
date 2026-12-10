import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { cache } from "react";
import { Logo } from "@/components/AppHeader";
import { TripView } from "@/components/TripView";
import { formatRange, sortTrips } from "@/lib/geo";
import { routeLabel } from "@/lib/route";
import { createClient } from "@/lib/supabase/server";
import { signPhotos, type PhotoRow } from "@/lib/trip-photos";
import type { Excursion, Stop, Trip, Units } from "@/lib/types";

type Params = { params: Promise<{ token: string }> };

type Shared = {
  trip: Omit<Trip, "stops" | "excursions">;
  stops: Stop[];
  excursions: Excursion[];
  photos: PhotoRow[];
  owner: { username: string | null; display_name: string | null; units: Units } | null;
};

/** A private trip opened with its secret link ("Compartir con enlace"), signed in or not. */
const loadShared = cache(async (token: string) => {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_shared_trip", { p_token: token });
  if (error) console.error(`shared trip failed: ${error.code} ${error.message}`);
  const shared = data as Shared | null;
  if (!shared?.trip) notFound();
  const [trip] = sortTrips([{ ...shared.trip, stops: shared.stops, excursions: shared.excursions }]);
  const { data: claims } = await supabase.auth.getClaims();
  const viewer = claims?.claims?.sub as string | undefined;
  return {
    trip,
    photos: shared.photos,
    owner: {
      name: shared.owner?.display_name || shared.owner?.username || "",
      units: shared.owner?.units ?? "km",
    },
    signedIn: Boolean(viewer),
    isOwner: viewer === trip.user_id,
  };
});

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { trip, owner } = await loadShared((await params).token);
  const [t, locale] = await Promise.all([getTranslations("trip"), getLocale()]);
  const description = [trip.start_date ? formatRange(trip, locale) : null, routeLabel(trip.stops) || null]
    .filter(Boolean)
    .join(" · ");
  const title = owner.name ? `${trip.title} · ${t("byline", { name: owner.name })}` : trip.title;
  return {
    title,
    description,
    // Shared by link only: search engines are asked not to index or follow it.
    robots: { index: false, follow: false },
    openGraph: { title, description, type: "article" },
  };
}

export default async function SharedTripPage({ params }: Params) {
  const { token } = await params;
  const { trip, photos: rows, owner, signedIn, isOwner } = await loadShared(token);
  const [photos, t] = await Promise.all([signPhotos(rows, trip), getTranslations("trip")]);
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
          <Logo href={signedIn ? "/atlas" : "/"} />
          {isOwner ? (
            <Link href={`/trips/${trip.id}`} className="btn btn-sm">
              {t("openOwn")}
            </Link>
          ) : (
            !signedIn && (
              <Link href="/login" className="btn btn-sm">
                {t("signIn")}
              </Link>
            )
          )}
        </div>
      </header>
      {/* No home and no editing on a shared page (see TripView). */}
      <TripView
        trip={trip}
        photos={photos}
        units={owner.units}
        home={null}
        owner={false}
        byline={owner.name || undefined}
      />
    </>
  );
}
