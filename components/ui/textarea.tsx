import type { ComponentProps } from "react";
import { inputClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** shadcn/ui Textarea. */
function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(inputClass, "min-h-16", className)} {...props} />;
}

export { Textarea };
