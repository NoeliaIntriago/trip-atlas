import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Stamp } from "@/components/ui/Stamp";
import { Icon } from "@/components/ui/Icon";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center justify-items-start gap-4 px-4">
      <Stamp code="?" year="404" size={64} />
      <h1 className="text-4xl font-extrabold tracking-[-0.03em]">{t("title")}</h1>
      <p className="text-body">{t("body")}</p>
      <Link href="/atlas" className="btn btn-primary">
        <Icon name="left" />
        {t("back")}
      </Link>
    </main>
  );
}
