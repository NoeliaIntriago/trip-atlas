import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LanguageSwitch } from "@/components/LanguageSwitch";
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
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-6 px-4 py-12">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-5xl leading-none">Trip Atlas</h1>
          <p className="mt-3 text-soft">{t("subtitle")}</p>
        </div>
        <LanguageSwitch />
      </div>
      <LoginForm next={safe} error={error} />
    </main>
  );
}
