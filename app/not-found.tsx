import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 px-4">
      <h1 className="font-display text-4xl">{t("title")}</h1>
      <p className="text-soft">{t("body")}</p>
      <Link href="/atlas" className="btn w-max">{t("back")}</Link>
    </main>
  );
}
