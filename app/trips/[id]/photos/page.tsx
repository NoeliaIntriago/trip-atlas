import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { AppHeader } from "@/components/AppHeader";
import { PhotoUploader } from "@/components/PhotoUploader";
import { Icon } from "@/components/ui/Icon";
import { QUOTA_BYTES } from "@/lib/photos";
import { requireProfile } from "@/lib/profile";
import { PageContainer } from "@/components/ui/PageContainer";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("photos");
  return { title: t("title") };
}

export default async function AddPhotosPage({ params }: Params) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { supabase, userId, profile, email } = await requireProfile(`/trips/${id}/photos`);
  const [{ data: trip }, { data: used }, t] = await Promise.all([
    supabase.from("trips").select("id,title").eq("id", id).eq("user_id", userId).maybeSingle(),
    supabase.rpc("photo_bytes_used"),
    getTranslations("photos"),
  ]);
  if (!trip) notFound();

  return (
    <>
      <AppHeader profile={profile} email={email} />
      <PageContainer className="pt-7 pb-16">
        <Link
          href={`/trips/${trip.id}`}
          className="mb-2 inline-flex items-center gap-1 text-ui text-soft no-underline hover:text-ink"
        >
          <Icon name="left" size={16} />
          {trip.title}
        </Link>
        <h1 className="mb-6 text-[clamp(32px,5vw,44px)] leading-none font-extrabold tracking-[-0.03em]">
          {t("title")}
        </h1>
        <PhotoUploader tripId={trip.id} used={Number(used ?? 0)} quota={QUOTA_BYTES} />
      </PageContainer>
    </>
  );
}
