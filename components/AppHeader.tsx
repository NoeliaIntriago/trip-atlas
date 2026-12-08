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
  active?: "atlas" | "settings";
}) {
  const t = await getTranslations("nav");
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
        <div className="flex min-w-0 items-center gap-6">
          <Logo href="/atlas" />
          {/* One section for now, and the logo already goes there: hidden on phones to keep one row. */}
          <nav aria-label={t("main")} className="flex gap-1 max-sm:hidden">
            <Link
              href="/atlas"
              aria-current={active === "atlas" ? "page" : undefined}
              className={`rounded-lg px-3 py-2.5 text-[15px] font-semibold no-underline ${active === "atlas" ? "bg-mist text-ink" : "text-soft hover:text-ink"}`}
            >
              {t("atlas")}
            </Link>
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
