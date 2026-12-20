import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppHeader } from "@/components/AppHeader";
import { PhotoTripBuilder } from "@/components/PhotoTripBuilder";
import { requireProfile } from "@/lib/profile";
import { PageContainer } from "@/components/ui/PageContainer";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("fromPhotos");
  return { title: t("title") };
}

export default async function TripFromPhotosPage() {
  const { profile, email, home } = await requireProfile("/trips/new/photos");
  return (
    <>
      <AppHeader profile={profile} email={email} />
      <PageContainer className="pt-7 pb-16">
        <PhotoTripBuilder home={home} />
      </PageContainer>
    </>
  );
}
