import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { Avatar } from "@/components/ui/Avatar";
import { Icon } from "@/components/ui/Icon";
import type { Profile } from "@/lib/types";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 text-[22px] font-extrabold tracking-[-0.02em] text-ink no-underline hover:text-ink"
    >
      <span className="text-pin">
        <Icon name="pin" size={22} />
      </span>
      Trip Atlas
    </Link>
  );
}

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
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3.5 sm:px-8">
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
                className={`rounded-lg px-3 py-2.5 text-[15px] font-semibold no-underline ${active === key ? "bg-mist text-ink" : "text-soft hover:text-ink"}`}
              >
                {t(key)}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Link href="/trips/new" className="btn btn-primary max-sm:hidden">
            <Icon name="plus" />
            {t("addTrip")}
          </Link>
          <Link
            href="/trips/new"
            aria-label={t("addTrip")}
            className="icon-btn bg-accent text-on-accent hover:bg-accent-strong sm:hidden"
          >
            <Icon name="plus" size={20} />
          </Link>
          <LanguageSwitch />
          <Link
            href="/settings"
            aria-label={t("settings")}
            aria-current={active === "settings" ? "page" : undefined}
            className="rounded-full"
          >
            <Avatar profile={profile} email={email} />
          </Link>
        </div>
      </div>
    </header>
  );
}
