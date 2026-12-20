import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const SIZES = {
  /** Landing and welcome headlines. */
  lg: "text-[clamp(40px,6vw,64px)]",
  /** Every other page. */
  md: "text-[clamp(32px,5vw,44px)]",
};

/** A page's h1, in one of two sizes. */
export function PageTitle({ size = "md", className, ...props }: ComponentProps<"h1"> & { size?: keyof typeof SIZES }) {
  return <h1 className={cn(SIZES[size], "leading-none font-extrabold tracking-[-0.03em]", className)} {...props} />;
}
