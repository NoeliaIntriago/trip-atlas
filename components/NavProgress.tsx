"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * A thin bar at the top and a "busy" cursor from the moment an in-app link is clicked
 * until the new page shows. Without it, a slow page (or the dev server compiling one)
 * looks like the click did nothing.
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");

  // A new page arrived: finish the bar.
  const [shown, setShown] = useState(pathname + "?" + search);
  if (shown !== pathname + "?" + search) {
    setShown(pathname + "?" + search);
    if (state === "loading") setState("done");
  }

  useEffect(() => {
    const click = (e: MouseEvent) => {
      // Not e.defaultPrevented: Next's <Link> always sets it. A handler that keeps you on the page
      // (e.g. "leave without saving?" → Cancel) calls stopPropagation, so the click never gets here.
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.("a");
      if (!a || !a.href || a.target || a.hasAttribute("download")) return;
      const url = new URL(a.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // same page, or a #section
      setState("loading");
    };
    window.addEventListener("click", click);
    return () => window.removeEventListener("click", click);
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    if (state === "loading") {
      html.dataset.navigating = "";
      const giveUp = setTimeout(() => setState("done"), 20000); // never spin forever
      return () => clearTimeout(giveUp);
    }
    delete html.dataset.navigating;
    if (state === "done") {
      const hide = setTimeout(() => setState("idle"), 300);
      return () => clearTimeout(hide);
    }
  }, [state]);

  if (state === "idle") return null;
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px]">
      <div className={`nav-progress h-full bg-primary ${state === "done" ? "nav-progress-done" : ""}`} />
    </div>
  );
}
