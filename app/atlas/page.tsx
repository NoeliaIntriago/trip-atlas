import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AtlasMap, type MapTrip } from "@/components/AtlasMap";
import { Timeline } from "@/components/Timeline";
import { atlasStats, sortTrips } from "@/lib/geo";
import { createClient } from "@/lib/supabase/server";
import { TRIP_SELECT, type Trip } from "@/lib/types";

export const metadata: Metadata = { title: "My atlas" };

export default async function AtlasPage() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/login");

  const { data, error } = await supabase.from("trips").select(TRIP_SELECT).eq("user_id", userId);
  if (error) console.error(`load trips failed: ${error.code} ${error.message}`);
  const trips = sortTrips((data ?? []) as unknown as Trip[]);
  const stats = atlasStats(trips);
  const mapTrips: MapTrip[] = trips.map((t) => ({
    id: t.id,
    title: t.title,
    stops: t.stops.map((s) => ({ tripId: t.id, title: t.title, place: s.place_name, lat: s.lat, lng: s.lng })),
  }));

  const figures: [number, string, string][] = [
    [stats.trips, "trip", "trips"],
    [stats.countries, "country", "countries"],
    [stats.places, "place", "places"],
    [stats.km, "km travelled", "km travelled"],
  ];

  return (
    <>
      <header className="mx-auto flex max-w-[1240px] flex-wrap items-end justify-between gap-x-8 gap-y-4 px-4 pt-7 pb-5 sm:px-[4vw]">
        <div>
          <h1 className="font-display text-[clamp(34px,5vw,52px)] leading-none">Trip Atlas</h1>
          <p className="mt-2 text-soft">Every place I&apos;ve been, pinned and in order.</p>
        </div>
        <dl className="flex flex-wrap gap-x-7 gap-y-2">
          {figures.map(([n, one, many]) => (
            <div key={many}>
              <dt className="sr-only">{many}</dt>
              <dd className="font-display text-3xl leading-none">{n.toLocaleString("en")}</dd>
              <dd className="text-sm text-soft">{n === 1 ? one : many}</dd>
            </div>
          ))}
        </dl>
        <div className="flex gap-2">
          <Link href="/trips/new" className="btn btn-primary">Add a trip</Link>
          <form action="/auth/signout" method="post">
            <button className="btn" type="submit">Sign out</button>
          </form>
        </div>
      </header>

      <section className="bg-sea">
        <AtlasMap trips={mapTrips} linkToCards />
      </section>

      <main className="mx-auto max-w-[1240px] px-4 pt-6 pb-16 sm:px-[4vw]">
        {error ? (
          <p role="alert" className="panel text-pin">Your trips couldn&apos;t be loaded. Refresh to try again.</p>
        ) : trips.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-line p-8 text-center">
            <h2 className="font-display text-3xl">No trips yet</h2>
            <p className="mx-auto mt-2 max-w-md text-soft">
              Add your first trip: a name, the dates and the places you stopped. It shows up on the map as a route.
            </p>
            <Link href="/trips/new" className="btn btn-primary mt-4">Add a trip</Link>
          </div>
        ) : (
          <Timeline trips={trips} editable />
        )}
      </main>
    </>
  );
}
