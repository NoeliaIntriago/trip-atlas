"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { setTheme } from "@/lib/theme-actions";
import { themes, type Theme } from "@/lib/theme";

const ICONS: Record<Theme, IconName> = { system: "monitor", light: "sun", dark: "moon" };

/** Automático | Claro | Oscuro. Applies at once, then saves the choice in a cookie. */
export function ThemeSwitch({ current }: { current: Theme }) {
  const t = useTranslations("settings");
  const router = useRouter();
  const [chosen, setChosen] = useState(current);
  const [pending, start] = useTransition();

  const choose = (theme: Theme) => {
    setChosen(theme);
    const html = document.documentElement;
    if (theme === "system") delete html.dataset.theme;
    else html.dataset.theme = theme;
    start(async () => {
      await setTheme(theme);
      router.refresh();
    });
  };

  return (
    <div role="group" aria-label={t("theme")} className="inline-flex flex-wrap rounded-full bg-mist p-0.5">
      {themes.map((theme) => (
        <button
          key={theme}
          type="button"
          aria-pressed={theme === chosen}
          disabled={pending}
          onClick={() => choose(theme)}
          className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold ${
            theme === chosen ? "bg-ink text-bg" : "text-soft hover:text-ink"
          }`}
        >
          <Icon name={ICONS[theme]} size={16} />
          {t(`themes.${theme}`)}
        </button>
      ))}
    </div>
  );
}
