"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { WithTooltip } from "@/components/ui/tooltip";

/** "Volver arriba": shows once you have scrolled a little way down. */
export function BackToTop() {
  const t = useTranslations("common");
  const [shown, setShown] = useState(false);

  useEffect(() => {
    // Once the page header is out of sight (300 px, or half a short screen).
    const check = () => setShown(window.scrollY > Math.min(300, window.innerHeight / 2));
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);

  if (!shown) return null;
  return (
    <WithTooltip label={t("backToTop")} side="left">
      <button
        type="button"
        aria-label={t("backToTop")}
        onClick={() => {
          const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
          // Keyboard users land at the top too, not only the screen.
          const top = document.querySelector<HTMLElement>("h1") ?? document.querySelector<HTMLElement>("main");
          if (top) {
            if (!top.hasAttribute("tabindex")) top.setAttribute("tabindex", "-1");
            top.focus({ preventScroll: true });
          }
        }}
        className="fixed right-4 bottom-5 z-40 grid size-12 cursor-pointer place-items-center rounded-full border border-line bg-surface text-ink shadow-lg hover:bg-mist focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary sm:right-6 print:hidden"
      >
        <Icon name="up" size={22} />
      </button>
    </WithTooltip>
  );
}
