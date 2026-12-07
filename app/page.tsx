import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { getUserId } from "@/lib/supabase/server";

export default async function Home() {
  if (await getUserId()) redirect("/atlas");
  const t = await getTranslations("home");
  return (
    <main className="min-h-dvh bg-sea text-white">
      <div className="mx-auto grid min-h-dvh max-w-5xl content-center gap-6 px-4 py-16">
        <div className="flex justify-end">
          <LanguageSwitch tone="light" />
        </div>
        <h1 className="font-display text-5xl leading-none sm:text-7xl">Trip Atlas</h1>
        <p className="max-w-xl text-lg text-white/85">{t("pitch")}</p>
        <div>
          <Link href="/login" className="btn btn-primary">{t("cta")}</Link>
        </div>
      </div>
    </main>
  );
}
