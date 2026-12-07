import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { AtlasMap, type MapTrip } from "@/components/AtlasMap";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { Timeline } from "@/components/Timeline";
import { atlasStats, sortTrips } from "@/lib/geo";
import { createClient } from "@/lib/supabase/server";
import { TRIP_SELECT, type Trip } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("atlas") };
}

export default async function AtlasPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const [t, tc, locale] = await Promise.all([getTranslations("atlas"), getTranslations("common"), getLocale()]);
  const { data, error } = await supabase.from("trips").select(TRIP_SELECT).eq("user_id", userId);
  if (error) console.error(`load trips failed: ${error.code} ${error.message}`);
  const trips = sortTrips((data ?? []) as unknown as Trip[]);
  const stats = atlasStats(trips);
  const mapTrips: MapTrip[] = trips.map((trip) => ({
    id: trip.id,
    title: trip.title,
    stops: trip.stops.map((s) => ({ tripId: trip.id, title: trip.title, place: s.place_name, lat: s.lat, lng: s.lng })),
  }));

  const figures: [number, string][] = [
    [stats.trips, t("stats.trips", { count: stats.trips })],
    [stats.countries, t("stats.countries", { count: stats.countries })],
    [stats.places, t("stats.places", { count: stats.places })],
    [stats.km, t("stats.km")],
  ];

  return (
    <>
      <header className="mx-auto flex max-w-[1240px] flex-wrap items-end justify-between gap-x-8 gap-y-4 px-4 pt-7 pb-5 sm:px-[4vw]">
        <div>
          <h1 className="font-display text-[clamp(34px,5vw,52px)] leading-none">{t("title")}</h1>
          <p className="mt-2 text-soft">{t("subtitle")}</p>
        </div>
        <ul className="flex flex-wrap gap-x-7 gap-y-2">
          {figures.map(([n, label]) => (
            <li key={label}>
              <div className="font-display text-3xl leading-none">{n.toLocaleString(locale)}</div>
              <div className="text-sm text-soft">{label}</div>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-2">
          <LanguageSwitch />
          <Link href="/trips/new" className="btn btn-primary">{tc("addTrip")}</Link>
          <form action="/auth/signout" method="post">
            <button className="btn" type="submit">{tc("signOut")}</button>
          </form>
        </div>
      </header>

      <section className="bg-sea">
        <AtlasMap trips={mapTrips} linkToCards />
      </section>

      <main className="mx-auto max-w-[1240px] px-4 pt-6 pb-16 sm:px-[4vw]">
        {error ? (
          <p role="alert" className="panel text-pin">{t("loadError")}</p>
        ) : trips.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-line p-8 text-center">
            <h2 className="font-display text-3xl">{t("emptyTitle")}</h2>
            <p className="mx-auto mt-2 max-w-md text-soft">{t("emptyBody")}</p>
            <Link href="/trips/new" className="btn btn-primary mt-4">{tc("addTrip")}</Link>
          </div>
        ) : (
          <Timeline trips={trips} editable />
        )}
      </main>
    </>
  );
}
