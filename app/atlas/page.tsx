import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { AppHeader } from "@/components/AppHeader";
import { AtlasView } from "@/components/AtlasView";
import { Icon } from "@/components/ui/Icon";
import { Stamp } from "@/components/ui/Stamp";
import { atlasStats, distance, sortTrips } from "@/lib/geo";
import { requireProfile } from "@/lib/profile";
import { coverThumbs } from "@/lib/trip-photos";
import { TRIP_SELECT, WISH_SELECT, type Trip, type Wish } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageTitle } from "@/components/ui/PageTitle";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("atlas") };
}

export default async function AtlasPage() {
  const { supabase, userId, email, profile, home } = await requireProfile("/atlas");
  const [t, tn, locale] = await Promise.all([getTranslations("atlas"), getTranslations("nav"), getLocale()]);
  const [{ data, error }, { data: wishRows, error: wishError }] = await Promise.all([
    supabase.from("trips").select(TRIP_SELECT).eq("user_id", userId),
    supabase.from("wishes").select(WISH_SELECT).eq("user_id", userId),
  ]);
  if (error) console.error(`load trips failed: ${error.code} ${error.message}`);
  // Without the list the atlas still works, just with no hollow pins.
  if (wishError) console.error(`load wishes failed: ${wishError.code} ${wishError.message}`);
  const wishes = ((wishRows ?? []) as Wish[]).map((w) => ({
    id: w.id,
    place: w.place_name,
    note: w.note,
    lat: w.lat,
    lng: w.lng,
  }));
  const trips = sortTrips((data ?? []) as unknown as Trip[]);
  const covers = await coverThumbs(supabase, trips);
  const stats = atlasStats(trips, home);
  const figures: [number, string][] = [
    [stats.trips, t("stats.trips", { count: stats.trips })],
    [stats.countries, t("stats.countries", { count: stats.countries })],
    [distance(stats.km, profile.units), t(profile.units === "mi" ? "stats.mi" : "stats.km")],
    [stats.places, t("stats.places", { count: stats.places })],
  ];

  return (
    <>
      <AppHeader profile={profile} email={email} />
      <PageContainer as="section" className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pt-7 pb-6">
        <div>
          <PageTitle>{t("title")}</PageTitle>
          <p className="mt-2 text-lead text-soft">{trips.length ? t("subtitle") : t("empty.ready")}</p>
        </div>
        {trips.length > 0 && (
          <ul aria-label={t("totals")} className="flex flex-wrap gap-x-8 gap-y-3">
            {figures.map(([n, label]) => (
              <li key={label}>
                <div className="text-[32px] leading-none font-extrabold">{n.toLocaleString(locale)}</div>
                <div className="text-sm text-soft">{label}</div>
              </li>
            ))}
          </ul>
        )}
      </PageContainer>

      {error ? (
        <PageContainer className="pb-16">
          <Alert variant="destructive" className="rounded-card p-5 text-base">
            {t("loadError")}
          </Alert>
        </PageContainer>
      ) : trips.length === 0 ? (
        <EmptyAtlas t={t} addLabel={tn("addTrip")} />
      ) : (
        <AtlasView trips={trips} home={home} covers={covers} wishes={wishes} />
      )}
    </>
  );
}

function EmptyAtlas({ t, addLabel }: { t: Awaited<ReturnType<typeof getTranslations<"atlas">>>; addLabel: string }) {
  const steps = [t("empty.step1"), t("empty.step2"), t("empty.step3")];
  return (
    <PageContainer className="flex flex-wrap items-center gap-12 pt-3 pb-12">
      <div className="grid min-w-0 flex-[1_1_440px] gap-3.5">
        <h2 className="text-[32px] leading-[1.1] font-extrabold">{t("empty.title")}</h2>
        <p className="max-w-[52ch] text-lead leading-normal text-body">{t("empty.body")}</p>
        <div>
          <ButtonLink href="/trips/new" variant="primary" icon="plus">
            {addLabel}
          </ButtonLink>
        </div>
        <ol className="mt-2.5 grid gap-2.5">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-3 text-ui">
              <span className="grid size-[26px] shrink-0 place-items-center rounded-full bg-pin text-meta font-extrabold text-white">
                {i + 1}
              </span>
              {s}
            </li>
          ))}
        </ol>
      </div>
      <div aria-hidden="true" className="flex flex-[1_1_380px] justify-center">
        <div className="w-full max-w-[420px] -rotate-2 overflow-hidden rounded-md border-2 border-dashed border-soft/40 bg-surface shadow-[0_18px_30px_-22px_var(--shadow)]">
          <div className="relative grid h-[220px] place-items-center bg-[repeating-linear-gradient(135deg,var(--mist)_0_14px,var(--mist-strong)_14px_28px)] text-soft/70">
            <Icon name="map" size={44} />
            <div className="absolute top-3.5 right-3.5">
              <Stamp code="?" year={t("empty.soon")} />
            </div>
          </div>
          <div className="grid gap-2.5 px-5 pt-[18px] pb-[22px]">
            <div className="h-2.5 w-2/5 rounded bg-line" />
            <div className="text-[22px] font-extrabold tracking-[-0.02em] text-soft/70">{t("empty.card")}</div>
            <div className="h-2.5 w-[70%] rounded bg-mist-strong" />
            <div className="h-2.5 w-[90%] rounded bg-line" />
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
