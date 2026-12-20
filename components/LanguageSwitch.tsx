"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocale } from "@/i18n/actions";
import { locales } from "@/i18n/config";
import { single, ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const NAMES: Record<string, string> = { es: "Español", en: "English" };

/** ES | EN toggle. Saves the choice in a cookie and re-renders the page. */
export function LanguageSwitch() {
  const t = useTranslations("common");
  const current = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <ToggleGroup
      variant="segment"
      aria-label={t("language")}
      value={[current]}
      onValueChange={single((l: string) =>
        start(async () => {
          await setLocale(l);
          router.refresh();
        }),
      )}
      disabled={pending}
    >
      {locales.map((l) => (
        <ToggleGroupItem key={l} value={l} lang={l} title={NAMES[l]} className="min-w-11 px-3 uppercase">
          {l}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
