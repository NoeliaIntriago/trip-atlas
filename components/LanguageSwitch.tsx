"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocale } from "@/i18n/actions";
import { locales } from "@/i18n/config";

const NAMES: Record<string, string> = { es: "Español", en: "English" };

/** ES | EN toggle. Saves the choice in a cookie and re-renders the page. */
export function LanguageSwitch({ tone = "ink" }: { tone?: "ink" | "light" }) {
  const t = useTranslations("common");
  const current = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  const base = tone === "light" ? "border-white/60 text-white" : "border-line text-ink";

  return (
    <div role="group" aria-label={t("language")} className={`inline-flex rounded-full border ${base} p-0.5`}>
      {locales.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={l === current}
          title={NAMES[l]}
          disabled={pending}
          onClick={() =>
            start(async () => {
              await setLocale(l);
              router.refresh();
            })
          }
          className={`min-h-9 min-w-11 cursor-pointer rounded-full px-3 text-sm font-semibold uppercase ${
            l === current ? (tone === "light" ? "bg-white text-sea" : "bg-ink text-bg") : "opacity-70 hover:opacity-100"
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
