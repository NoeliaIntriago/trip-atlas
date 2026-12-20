"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { single, ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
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
    <ToggleGroup
      variant="segment"
      aria-label={t("theme")}
      value={[chosen]}
      onValueChange={single(choose)}
      disabled={pending}
    >
      {themes.map((theme) => (
        <ToggleGroupItem key={theme} value={theme}>
          <Icon name={ICONS[theme]} size={16} />
          {t(`themes.${theme}`)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
