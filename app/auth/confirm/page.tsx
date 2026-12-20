import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/AppHeader";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { Icon } from "@/components/ui/Icon";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { safeNext } from "@/lib/safe-next";
import { confirmSignIn } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("signIn"), robots: { index: false } };
}

/**
 * Email links land here. Signing in waits for a press of "Continuar" (a POST), because some mail
 * services open every link in an email to scan it, and a one-time link opened by them is used up.
 */
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string; next?: string }>;
}) {
  const { token_hash, type, next } = await searchParams;
  const t = await getTranslations("confirm");
  return (
    <div className="flex min-h-dvh flex-col px-6 py-8 sm:px-8">
      <div className="flex items-center justify-between">
        <Logo />
        <LanguageSwitch />
      </div>
      <main className="flex flex-1 items-center justify-center py-8">
        <div className="grid w-full max-w-[400px] gap-5">
          <span className="inline-grid size-14 place-items-center rounded-full bg-mist text-primary">
            <Icon name="mail" size={28} />
          </span>
          <h1 className="text-[40px] leading-[1.05] font-extrabold tracking-[-0.03em]">{t("title")}</h1>
          <p className="text-base leading-relaxed text-body">{t("body")}</p>
          <form action={confirmSignIn}>
            <input type="hidden" name="token_hash" value={token_hash ?? ""} />
            <input type="hidden" name="type" value={type ?? "email"} />
            <input type="hidden" name="next" value={safeNext(next)} />
            <SubmitButton icon="right" variant="primary" className="w-full">
              {t("continue")}
            </SubmitButton>
          </form>
        </div>
      </main>
    </div>
  );
}
