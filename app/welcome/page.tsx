import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/ui/Logo";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ProfileAvatar } from "@/components/ui/ProfileAvatar";
import { WorldMap } from "@/components/ui/WorldMap";
import { requireProfile } from "@/lib/profile";
import { safeNext } from "@/lib/safe-next";
import { WelcomeForm } from "./WelcomeForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("welcome") };
}

/** "Completa tu perfil": shown once, after the first sign-in. */
export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const safe = safeNext(next);
  const { profile, email } = await requireProfile("/welcome");
  if (profile.onboarded_at) redirect(safe);

  const t = await getTranslations("welcome");
  const fromGoogle = Boolean(profile.display_name || profile.avatar_url);

  return (
    <div className="flex min-h-dvh flex-wrap">
      <section className="flex flex-[1_1_460px] flex-col justify-between gap-6 bg-mist p-6 sm:p-8">
        <Logo href="/atlas" />
        <WorldMap className="max-md:hidden" />
        <p className="text-ui text-soft">{t("side")}</p>
      </section>
      <main className="flex flex-[1_1_520px] flex-col px-6 py-8 sm:px-8">
        <div className="flex justify-end">
          <LanguageSwitch />
        </div>
        <div className="flex flex-1 items-center justify-center py-8">
          <div className="grid w-full max-w-[440px] gap-5">
            <h1 className="text-[40px] leading-[1.05] font-extrabold tracking-[-0.03em]">{t("title")}</h1>
            <p className="text-base leading-relaxed text-body">{fromGoogle ? t("leadGoogle") : t("leadEmail")}</p>
            <div className="flex items-center gap-4">
              <ProfileAvatar profile={profile} email={email} size={80} />
              <span className="text-sm text-soft">{profile.avatar_url ? t("photoGoogle") : t("photoInitial")}</span>
            </div>
            <WelcomeForm
              profile={profile}
              next={safe}
              nameHint={profile.display_name ? t("nameHintGoogle") : t("nameHintEmail")}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
