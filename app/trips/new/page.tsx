import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { TripForm } from "@/components/TripForm";
import { Icon } from "@/components/ui/Icon";
import { requireProfile } from "@/lib/profile";
import { WISH_SELECT, type Wish } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("newTrip") };
}

export default async function NewTripPage({ searchParams }: { searchParams: Promise<{ wish?: string }> }) {
  const { wish: wishId } = await searchParams;
  const { supabase, profile, email, home } = await requireProfile(
    wishId ? `/trips/new?wish=${encodeURIComponent(wishId)}` : "/trips/new",
  );
  const [t, tf, tw] = await Promise.all([
    getTranslations("meta"),
    getTranslations("fromPhotos"),
    getTranslations("wishes"),
  ]);
  // "Ya lo visité" from Por visitar: the place starts the route. A wrong or old id
  // (already a trip, or someone else's) just opens an empty editor.
  let wish: Wish | null = null;
  if (wishId && /^[0-9a-f-]{36}$/i.test(wishId)) {
    const { data } = await supabase.from("wishes").select(WISH_SELECT).eq("id", wishId).maybeSingle();
    wish = (data as Wish | null) ?? null;
  }
  return (
    <>
      <AppHeader profile={profile} email={email} />
      <main className="mx-auto max-w-[1240px] px-4 pt-7 pb-16 sm:px-8">
        {wish ? (
          <div role="status" className="mb-6 flex items-start gap-3 rounded-[10px] bg-mist px-4 py-3 text-[15px]">
            <span className="mt-0.5 text-pin">
              <Icon name="pin" />
            </span>
            <span>
              <strong>{tw("fromWish", { place: wish.place_name })}</strong> {tw("fromWishHint")}
            </span>
          </div>
        ) : (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-mist px-4 py-3">
            <span className="flex items-center gap-2.5 text-[15px]">
              <span className="text-accent">
                <Icon name="camera" />
              </span>
              {tf("startHint")}
            </span>
            <Link href="/trips/new/photos" className="btn btn-sm btn-white">
              <Icon name="upload" />
              {tf("start")}
            </Link>
          </div>
        )}
        <TripForm title={t("newTrip")} units={profile.units} home={home} wish={wish ?? undefined} />
      </main>
    </>
  );
}
