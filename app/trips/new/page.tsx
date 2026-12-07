import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TripForm } from "@/components/TripForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("newTrip") };
}

export default async function NewTripPage() {
  const t = await getTranslations("meta");
  return (
    <main className="mx-auto max-w-[1240px] px-4 py-8 sm:px-[4vw]">
      <h1 className="mb-6 font-display text-[clamp(32px,4.5vw,48px)] leading-none">{t("newTrip")}</h1>
      <TripForm />
    </main>
  );
}
