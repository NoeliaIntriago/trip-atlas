import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/AppHeader";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { Icon, type IconName } from "@/components/ui/Icon";
import { WorldMap } from "@/components/ui/WorldMap";
import { getUserId } from "@/lib/supabase/server";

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
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
          <Logo />
          <div className="flex items-center gap-3">
            <LanguageSwitch />
            <Link href="/login" className="btn btn-primary max-sm:hidden">
              <Icon name="right" />
              {t("cta")}
            </Link>
          </div>
        </div>
      </header>
      <main>
        <section className="bg-mist">
          <div className="mx-auto grid max-w-[1240px] items-center gap-10 px-4 py-14 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="grid gap-5">
              <h1 className="text-[clamp(40px,6vw,64px)] leading-[1.02] font-extrabold tracking-[-0.035em]">
                {t("title")}
              </h1>
              <p className="max-w-[52ch] text-lg leading-relaxed text-body">{t("pitch")}</p>
              <div className="flex flex-wrap items-center gap-3">
                <Link href="/login" className="btn btn-primary">
                  <Icon name="right" />
                  {t("cta")}
                </Link>
                <span className="text-sm text-soft">{t("inviteOnly")}</span>
              </div>
            </div>
            <WorldMap pins={SAMPLE_PINS} label={t("mapLabel")} />
          </div>
        </section>
        <section className="mx-auto grid max-w-[1240px] gap-8 px-4 py-14 sm:grid-cols-3 sm:px-8">
          {features.map(([icon, title, body]) => (
            <div key={title} className="grid content-start gap-2">
              <span className="text-accent">
                <Icon name={icon} size={28} />
              </span>
              <h2 className="text-xl font-extrabold">{title}</h2>
              <p className="leading-relaxed text-body">{body}</p>
            </div>
          ))}
        </section>
      </main>
    </>
  );
}
