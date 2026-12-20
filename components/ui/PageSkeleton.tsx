import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { HeaderFrame } from "@/components/ui/HeaderFrame";
import { Logo } from "@/components/ui/Logo";
import { PageContainer } from "@/components/ui/PageContainer";
import { Skeleton } from "@/components/ui/skeleton";

/** Wraps a page's placeholder: announced once as "Cargando…", the grey blocks themselves are hidden from screen readers. */
export async function PageSkeleton({ children, header = true }: { children: ReactNode; header?: boolean }) {
  const t = await getTranslations("common");
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden="true">
        {header && (
          <HeaderFrame as="div">
            <div className="pointer-events-none">
              <Logo href="/atlas" />
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <Skeleton className="h-11 w-11 rounded-full sm:w-40" />
              <Skeleton className="h-10 w-[88px] rounded-full" />
              <Skeleton className="size-10 rounded-full" />
            </div>
          </HeaderFrame>
        )}
        {children}
      </div>
    </div>
  );
}

/** The trip editor's shape, for the new and edit pages. */
export function EditorSkeleton() {
  return (
    <PageContainer className="pt-7 pb-16">
      <div className="mb-11 flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-11 w-64" />
        <div className="flex gap-2.5">
          <Skeleton className="h-11 w-32 rounded-full" />
          <Skeleton className="h-11 w-40 rounded-full" />
        </div>
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
        <div className="grid content-start gap-[18px]">
          {[0, 1].map((i) => (
            <div key={i} className="grid gap-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-11" />
            </div>
          ))}
          <Skeleton className="h-24" />
          <Skeleton className="h-72 rounded-card" />
        </div>
        <Skeleton className="h-[clamp(260px,36vw,420px)] rounded-card" />
      </div>
    </PageContainer>
  );
}
