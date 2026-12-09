import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { TripForm } from "@/components/TripForm";
import { Icon } from "@/components/ui/Icon";
import { requireProfile } from "@/lib/profile";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("newTrip") };
}

export default async function NewTripPage() {
  const { profile, email, home } = await requireProfile("/trips/new");
  const [t, tf] = await Promise.all([getTranslations("meta"), getTranslations("fromPhotos")]);
  return (
    <>
      <AppHeader profile={profile} email={email} />
      <main className="mx-auto max-w-[1240px] px-4 pt-7 pb-16 sm:px-8">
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
        <TripForm title={t("newTrip")} units={profile.units} home={home} />
      </main>
    </>
  );
}
