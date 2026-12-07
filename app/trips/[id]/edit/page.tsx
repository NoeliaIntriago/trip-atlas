import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { TripForm } from "@/components/TripForm";
import { sortTrips } from "@/lib/geo";
import { createClient } from "@/lib/supabase/server";
import { TRIP_SELECT, type Trip } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("editTrip") };
}

export default async function EditTripPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const { data } = await supabase
    .from("trips")
    .select(TRIP_SELECT)
    .eq("id", id)
    .eq("user_id", claims?.claims?.sub ?? "")
    .maybeSingle();
  if (!data) notFound();
  const [trip] = sortTrips([data as unknown as Trip]);
  const [t, te] = await Promise.all([getTranslations("meta"), getTranslations("editor")]);

  return (
    <main className="mx-auto max-w-[1240px] px-4 py-8 sm:px-[4vw]">
      <h1 className="mb-6 font-display text-[clamp(32px,4.5vw,48px)] leading-none">{t("editTrip")}</h1>
      {error === "delete" && <p role="alert" className="panel mb-4 text-pin">{te("deleteFailed")}</p>}
      <TripForm trip={trip} />
    </main>
  );
}
