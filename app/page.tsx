import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/ui/Logo";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { Icon, type IconName } from "@/components/ui/Icon";
import { WorldMap } from "@/components/ui/WorldMap";
import { getUserId } from "@/lib/supabase/server";
import { ButtonLink } from "@/components/ui/button";
import { HeaderFrame } from "@/components/ui/HeaderFrame";
import { PageTitle } from "@/components/ui/PageTitle";
import { PageContainer } from "@/components/ui/PageContainer";

const SAMPLE_PINS = [
  { lat: 38.7, lng: -9.1 },
  { lat: 35, lng: 135.8 },
  { lat: -13.5, lng: -72 },
];

export default async function Home() {
  if (await getUserId()) redirect("/atlas");
  const t = await getTranslations("home");
  const features: [IconName, string, string][] = [
    ["pin", t("pinTitle"), t("pinBody")],
    ["calendar", t("datesTitle"), t("datesBody")],
    ["lock", t("privateTitle"), t("privateBody")],
  ];
  return (
    <>
      <HeaderFrame>
        <Logo />
        <div className="flex items-center gap-3">
          <LanguageSwitch />
          <ButtonLink href="/login" variant="primary" icon="right" className="max-sm:hidden">
            {t("cta")}
          </ButtonLink>
        </div>
      </HeaderFrame>
      <main>
        <section className="bg-mist">
          <PageContainer
            as="div"
            className="grid items-center gap-10 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"
          >
            <div className="grid gap-5">
              <PageTitle size="lg" className="leading-[1.02] tracking-[-0.035em]">
                {t("title")}
              </PageTitle>
              <p className="max-w-[52ch] text-lg leading-relaxed text-body">{t("pitch")}</p>
              <div className="flex flex-wrap items-center gap-3">
                <ButtonLink href="/login" variant="primary" icon="right">
                  {t("cta")}
                </ButtonLink>
                <span className="text-sm text-soft">{t("inviteOnly")}</span>
              </div>
            </div>
            <WorldMap pins={SAMPLE_PINS} label={t("mapLabel")} />
          </PageContainer>
        </section>
        <PageContainer as="section" className="grid gap-8 py-14 sm:grid-cols-3">
          {features.map(([icon, title, body]) => (
            <div key={title} className="grid content-start gap-2">
              <span className="text-primary">
                <Icon name={icon} size={28} />
              </span>
              <h2 className="text-xl font-extrabold">{title}</h2>
              <p className="leading-relaxed text-body">{body}</p>
            </div>
          ))}
        </PageContainer>
      </main>
    </>
  );
}
