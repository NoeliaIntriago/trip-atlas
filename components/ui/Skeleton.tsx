import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/AppHeader";

/** A grey block standing in for content that's still loading. */
export function Bone({ className = "" }: { className?: string }) {
  // Corner and colour classes passed in replace the defaults rather than fighting them.
  const corners = /(^|\s)rounded/.test(className) ? "" : "rounded-md";
  const colour = /(^|\s)bg-/.test(className) ? "" : "bg-mist-strong";
  return <div className={`animate-pulse motion-reduce:animate-none ${corners} ${colour} ${className}`} />;
}

/** Wraps a page's placeholder: announced once as "Cargando…", the grey blocks themselves are hidden from screen readers. */
export async function PageSkeleton({ children, header = true }: { children: ReactNode; header?: boolean }) {
  const t = await getTranslations("common");
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden="true">
        {header && (
          <div className="border-b border-line">
            <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
              <div className="pointer-events-none">
                <Logo href="/atlas" />
              </div>
              <div className="flex items-center gap-2 sm:gap-3">
                <Bone className="h-11 w-11 rounded-full sm:w-40" />
                <Bone className="h-10 w-[88px] rounded-full" />
                <Bone className="size-10 rounded-full" />
              </div>
            </div>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

/** The trip editor's shape, for the new and edit pages. */
export function EditorSkeleton() {
  return (
    <main className="mx-auto max-w-[1240px] px-4 pt-7 pb-16 sm:px-8">
      <div className="mb-11 flex flex-wrap items-center justify-between gap-3">
        <Bone className="h-11 w-64" />
        <div className="flex gap-2.5">
          <Bone className="h-11 w-32 rounded-full" />
          <Bone className="h-11 w-40 rounded-full" />
        </div>
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
        <div className="grid content-start gap-[18px]">
          {[0, 1].map((i) => (
            <div key={i} className="grid gap-2">
              <Bone className="h-4 w-28" />
              <Bone className="h-11" />
            </div>
          ))}
          <Bone className="h-24" />
          <Bone className="h-72 rounded-[10px]" />
        </div>
        <Bone className="h-[clamp(260px,36vw,420px)] rounded-[10px]" />
      </div>
    </main>
  );
}
