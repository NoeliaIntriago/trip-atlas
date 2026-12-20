import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppHeader } from "@/components/AppHeader";
import { TripForm } from "@/components/TripForm";
import { Icon } from "@/components/ui/Icon";
import { requireProfile } from "@/lib/profile";
import { WISH_SELECT, type Wish } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/PageContainer";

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
      <PageContainer className="pt-7 pb-16">
        {wish ? (
          <Alert className="mb-6 flex items-start gap-3 rounded-card px-4 py-3 text-ui text-ink">
            <span className="mt-0.5 text-pin">
              <Icon name="pin" />
            </span>
            <span>
              <strong>{tw("fromWish", { place: wish.place_name })}</strong> {tw("fromWishHint")}
            </span>
          </Alert>
        ) : (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-card bg-mist px-4 py-3">
            <span className="flex items-center gap-2.5 text-ui">
              <span className="text-primary">
                <Icon name="camera" />
              </span>
              {tf("startHint")}
            </span>
            <ButtonLink href="/trips/new/photos" size="sm" variant="outline" icon="upload">
              {tf("start")}
            </ButtonLink>
          </div>
        )}
        <TripForm title={t("newTrip")} units={profile.units} home={home} wish={wish ?? undefined} />
      </PageContainer>
    </>
  );
}
