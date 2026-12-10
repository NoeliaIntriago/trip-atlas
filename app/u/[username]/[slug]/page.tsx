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
import { loadTripPhotos } from "@/lib/trip-photos";
import { TRIP_SELECT, type Trip, type Units } from "@/lib/types";
import { usernameSchema } from "@/lib/validation";

type Params = { params: Promise<{ username: string; slug: string }> };

/** A public trip by its owner's username and its slug; anyone can open it, signed in or not. */
const loadPublicTrip = cache(async (username: string, slug: string) => {
  const name = usernameSchema.safeParse(decodeURIComponent(username));
  if (!name.success || slug.length > 200) notFound();
  const supabase = await createClient();
  const { data: owner } = await supabase
    .from("profiles")
    .select("id,username,display_name,units")
    .eq("username", name.data)
    .maybeSingle();
  if (!owner) notFound();
  const { data } = await supabase
    .from("trips")
    .select(TRIP_SELECT)
    .eq("user_id", owner.id)
    .eq("slug", decodeURIComponent(slug))
    .eq("is_public", true) // even its owner sees only public trips here
    .maybeSingle();
  if (!data) notFound();
  const [trip] = sortTrips([data as unknown as Trip]);
  const { data: claims } = await supabase.auth.getClaims();
  return {
    supabase,
    trip,
    owner: { name: (owner.display_name as string | null) || (owner.username as string), units: owner.units as Units },
    signedIn: Boolean(claims?.claims?.sub),
    isOwner: claims?.claims?.sub === owner.id,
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
  const { supabase, trip, owner, signedIn, isOwner } = await loadPublicTrip(username, slug);
  const [photos, t] = await Promise.all([loadTripPhotos(supabase, trip), getTranslations("trip")]);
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
      {/* No home and no editing on a public page (see TripView). */}
      <TripView trip={trip} photos={photos} units={owner.units} home={null} owner={false} byline={owner.name} />
    </>
  );
}
