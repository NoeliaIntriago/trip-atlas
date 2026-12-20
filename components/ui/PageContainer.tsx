import type { ComponentProps, ElementType } from "react";
import { cn } from "@/lib/utils";

/** A page's main column: centred, with the app's side padding. "narrow" for Ajustes and forms. */
export function PageContainer({
  as: Tag = "main",
  width = "page",
  className,
  ...props
}: ComponentProps<"main"> & { as?: ElementType; width?: "page" | "narrow" }) {
  return (
    <Tag
      className={cn("mx-auto w-full px-4 sm:px-8", width === "narrow" ? "max-w-narrow" : "max-w-page", className)}
      {...props}
    />
  );
}
