import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppHeader } from "@/components/AppHeader";
import { cookies } from "next/headers";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { isTheme, THEME_COOKIE } from "@/lib/theme";
import { ProfileAvatar } from "@/components/ui/ProfileAvatar";
import { PageContainer } from "@/components/ui/PageContainer";
import { PageTitle } from "@/components/ui/PageTitle";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { env } from "@/lib/env";
import { requireProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { HomeField } from "./HomeField";
import { InviteSection, type SentInvite } from "./InviteSection";
import { SettingsForm } from "./SettingsForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: t("settings") };
}

export default async function SettingsPage() {
  const { profile, email, home } = await requireProfile("/settings");
  const supabase = await createClient();
  const [t, tc, jar, sent] = await Promise.all([
    getTranslations("settings"),
    getTranslations("common"),
    cookies(),
    supabase.rpc("my_invites"),
  ]);
  if (sent.error) console.error(`my invites failed: ${sent.error.code} ${sent.error.message}`);
  const invites = (sent.data ?? []) as SentInvite[];
  const saved = jar.get(THEME_COOKIE)?.value;
  const theme = isTheme(saved) ? saved : "system";
  return (
    <>
      <AppHeader profile={profile} email={email} active="settings" />
      <PageContainer width="narrow" className="grid gap-8 pt-7 pb-16">
        <PageTitle>{t("title")}</PageTitle>

        <section aria-labelledby="profile-h" className="grid gap-5">
          <h2 id="profile-h" className="text-xl font-extrabold">
            {t("profile")}
          </h2>
          <div className="flex items-center gap-4">
            <ProfileAvatar profile={profile} email={email} size={72} />
          </div>
          <SettingsForm profile={profile} />
        </section>

        <section id="home" aria-labelledby="home-h" className="grid scroll-mt-5 gap-3 border-t border-line pt-6">
          <h2 id="home-h" className="text-xl font-extrabold">
            {t("home")}
          </h2>
          <HomeField home={home} />
        </section>

        <section aria-labelledby="prefs-h" className="grid gap-3 border-t border-line pt-6">
          <h2 id="prefs-h" className="text-xl font-extrabold">
            {t("preferences")}
          </h2>
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold">{tc("language")}</span>
            <LanguageSwitch />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold">{t("theme")}</span>
            <ThemeSwitch current={theme} />
          </div>
        </section>

        <section id="invite" aria-labelledby="invite-h" className="grid scroll-mt-5 gap-3 border-t border-line pt-6">
          <h2 id="invite-h" className="text-xl font-extrabold">
            {t("inviteTitle")}
          </h2>
          <InviteSection invites={invites} loginUrl={`${env.siteUrl}/login`} />
        </section>

        <section aria-labelledby="account-h" className="grid gap-3 border-t border-line pt-6">
          <h2 id="account-h" className="text-xl font-extrabold">
            {t("account")}
          </h2>
          <p className="text-body">{t("signedInAs", { email })}</p>
          <form action="/auth/signout" method="post" className="flex flex-wrap items-center gap-3">
            <SubmitButton icon="logout" name="scope" value="local">
              {tc("signOut")}
            </SubmitButton>
            <SubmitButton icon="logout" name="scope" value="global" variant="outline">
              {t("signOutEverywhere")}
            </SubmitButton>
          </form>
          <p className="text-sm text-body">{t("signOutEverywhereHint")}</p>
        </section>
      </PageContainer>
    </>
  );
}
