import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The top bar's frame: a bottom line and a page-wide row. Shared by AppHeader and the loading screens. */
export function HeaderFrame({
  as: Tag = "header",
  className,
  children,
}: {
  as?: "header" | "div";
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag className="border-b border-line">
      <div className={cn("mx-auto flex max-w-page items-center justify-between gap-3 px-4 py-3.5 sm:px-8", className)}>
        {children}
      </div>
    </Tag>
  );
}
