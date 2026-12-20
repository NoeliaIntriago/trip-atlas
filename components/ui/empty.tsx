import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Empty in the app's look: a dashed box for "nothing here yet", text on the left,
 * usually with one button that fixes it.
 */
function Empty({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="empty"
      className={cn("grid justify-items-start gap-3 rounded-card border-2 border-dashed border-line p-8", className)}
      {...props}
    />
  );
}

function EmptyTitle({ className, ...props }: ComponentProps<"p">) {
  return <p data-slot="empty-title" className={cn("text-lead font-semibold", className)} {...props} />;
}

function EmptyDescription({ className, ...props }: ComponentProps<"p">) {
  return <p data-slot="empty-description" className={cn("max-w-[56ch] text-body", className)} {...props} />;
}

export { Empty, EmptyDescription, EmptyTitle };
