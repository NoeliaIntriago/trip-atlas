import type { ComponentProps, HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** shadcn/ui Card in the app's look: white box, thin line, the soft postcard shadow. `as` picks the tag. */
function Card({ as = "div", className, ...props }: HTMLAttributes<HTMLElement> & { as?: "div" | "article" | "li" }) {
  // Same attributes whichever tag; typed as div so React's per-element handler types agree.
  const Tag = as as "div";
  return (
    <Tag
      data-slot="card"
      className={cn(
        "overflow-hidden rounded-md border border-line bg-surface text-card-foreground shadow-[0_8px_20px_-14px_var(--shadow)]",
        className,
      )}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("p-4", className)} {...props} />;
}

export { Card, CardContent };
