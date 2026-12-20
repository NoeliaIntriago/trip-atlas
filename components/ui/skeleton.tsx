import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** shadcn/ui Skeleton: a grey block standing in for content that's still loading. */
function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-md bg-mist-strong motion-reduce:animate-none", className)}
      {...props}
    />
  );
}

export { Skeleton };
