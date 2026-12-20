import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ButtonLink } from "@/components/ui/button";
import { HeaderFrame } from "@/components/ui/HeaderFrame";
import { Logo } from "@/components/ui/Logo";
import { ProfileAvatar } from "@/components/ui/ProfileAvatar";
import { Icon } from "@/components/ui/Icon";
import type { Profile } from "@/lib/types";

/** Top bar for signed-in pages. Sections from later phases are added here as they're built. */
export async function AppHeader({
  profile,
  email,
  active = "atlas",
}: {
  profile: Profile;
  email: string;
  active?: "atlas" | "wishes" | "settings";
}) {
  const t = await getTranslations("nav");
  return (
    <HeaderFrame className="flex-wrap gap-x-3 gap-y-1">
      <div className="flex min-w-0 items-center gap-6 max-sm:contents">
        <Logo href="/atlas" />
        {/* On phones the sections go on a second row, under the logo. */}
        <nav aria-label={t("main")} className="flex gap-1 max-sm:order-last max-sm:-ml-3 max-sm:w-full">
          {(
            [
              ["atlas", "/atlas"],
              ["wishes", "/wishes"],
            ] as const
          ).map(([key, href]) => (
            <Link
              key={key}
              href={href}
              aria-current={active === key ? "page" : undefined}
              className={`rounded-lg px-3 py-2.5 text-ui font-semibold no-underline ${active === key ? "bg-mist text-ink" : "text-soft hover:text-ink"}`}
            >
              {t(key)}
            </Link>
          ))}
        </nav>
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <ButtonLink href="/trips/new" variant="primary" icon="plus" className="max-sm:hidden">
          {t("addTrip")}
        </ButtonLink>
        <ButtonLink
          href="/trips/new"
          aria-label={t("addTrip")}
          variant="primary"
          size="icon"
          icon={<Icon name="plus" size={20} />}
          className="sm:hidden"
        />
        <LanguageSwitch />
        <Link
          href="/settings"
          aria-label={t("settings")}
          aria-current={active === "settings" ? "page" : undefined}
          className="rounded-full"
        >
          <ProfileAvatar profile={profile} email={email} />
        </Link>
      </div>
    </HeaderFrame>
  );
}
