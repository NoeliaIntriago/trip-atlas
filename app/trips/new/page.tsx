import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppHeader } from "@/components/AppHeader";
import { TripForm } from "@/components/TripForm";
import { requireProfile } from "@/lib/profile";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("newTrip") };
}

export default async function NewTripPage() {
  const { profile, email, home } = await requireProfile("/trips/new");
  const t = await getTranslations("meta");
  return (
    <>
      <AppHeader profile={profile} email={email} />
      <main className="mx-auto max-w-[1240px] px-4 pt-7 pb-16 sm:px-8">
        <TripForm title={t("newTrip")} units={profile.units} home={home} />
      </main>
    </>
  );
}
