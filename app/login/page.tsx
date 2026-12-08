import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/AppHeader";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { WorldMap } from "@/components/ui/WorldMap";
import { LoginForm } from "./LoginForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("signIn") };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const t = await getTranslations("login");
  const safe = next?.startsWith("/") && !next.startsWith("//") ? next : "/atlas";
  return (
    <div className="flex min-h-dvh flex-wrap">
      <section className="flex flex-[1_1_460px] flex-col justify-between gap-6 bg-mist p-6 max-md:min-h-0 sm:p-8">
        <Logo />
        <WorldMap className="max-md:hidden" />
        <p className="text-[15px] text-soft max-md:hidden">{t("tagline")}</p>
      </section>
      <main className="flex flex-[1_1_520px] flex-col px-6 py-8 sm:px-8">
        <div className="flex justify-end">
          <LanguageSwitch />
        </div>
        <div className="flex flex-1 items-center justify-center py-8">
          <div className="grid w-full max-w-[400px] gap-5">
            <LoginForm next={safe} error={error} />
          </div>
        </div>
      </main>
    </div>
  );
}
