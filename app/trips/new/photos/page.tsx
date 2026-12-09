import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppHeader } from "@/components/AppHeader";
import { PhotoTripBuilder } from "@/components/PhotoTripBuilder";
import { requireProfile } from "@/lib/profile";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("fromPhotos");
  return { title: t("title") };
}

export default async function TripFromPhotosPage() {
  const { profile, email, home } = await requireProfile("/trips/new/photos");
  return (
    <>
      <AppHeader profile={profile} email={email} />
      <main className="mx-auto max-w-[1240px] px-4 pt-7 pb-16 sm:px-8">
        <PhotoTripBuilder home={home} />
      </main>
    </>
  );
}
